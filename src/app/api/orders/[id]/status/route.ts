import { queryOne, withTx } from "@/lib/db";
import { requireSession, type Session } from "@/lib/auth";
import { parseBody, fail, ok, failFromError, HttpError, isResponse } from "@/lib/http";
import { orderStatusSchema } from "@/lib/validation";
import { ORDER_TRANSITIONS, riderEarningsUsd } from "@/lib/orderTransitions";
import { notify } from "@/lib/push";
import { awardPoints, pointsForFare, pointsForEarnings } from "@/lib/loyalty";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ORDER_STATUS_TEXT: Record<string, string> = {
  confirmed: "Your order was confirmed by the restaurant.",
  preparing: "Your food is being prepared.",
  ready_for_pickup: "Your order is ready for a rider to collect.",
  out_for_delivery: "Your order is on the way.",
  delivered: "Your order was delivered. Enjoy!",
  cancelled: "Your order was cancelled.",
};

const TIMESTAMP_FOR: Record<string, string> = {
  confirmed: "confirmed_at",
  ready_for_pickup: "ready_at",
  out_for_delivery: "picked_up_at",
  delivered: "delivered_at",
  cancelled: "cancelled_at",
};

/**
 * Move an order through its lifecycle.
 * Restaurants: confirm, prepare, mark ready, or cancel.
 * Customers: cancel while still pending or confirmed.
 * Assigned rider: mark delivered. Riders pick up through /claim.
 * Payment is cash on delivery, settled when the rider marks it delivered.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["customer", "restaurant", "rider"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, "Order not found");

  const body = await parseBody(req, orderStatusSchema);
  if (isResponse(body)) return body;

  try {
    const part = await withTx(async (db) => {
      const current = (
        await db.query<{
          status: string;
          restaurant_id: string;
          customer_id: string;
          rider_id: string | null;
          total_usd: number;
          total_ssp: number;
          delivery_fee_ssp: number;
          exchange_rate_ssp_per_usd: number;
          commission_rate: number;
          tip_usd: number;
        }>(
          `SELECT status, restaurant_id, customer_id, rider_id,
                  total_usd::float8 AS total_usd, total_ssp::float8 AS total_ssp,
                  delivery_fee_ssp::float8 AS delivery_fee_ssp,
                  exchange_rate_ssp_per_usd::float8 AS exchange_rate_ssp_per_usd,
                  commission_rate::float8 AS commission_rate,
                  tip_usd::float8 AS tip_usd
             FROM orders WHERE id = $1 FOR UPDATE`,
          [id],
        )
      ).rows[0];
      if (!current) throw new HttpError(404, "Order not found");

      assertMayMove(session, current, body.status);

      const allowed = ORDER_TRANSITIONS[current.status] ?? [];
      if (!allowed.includes(body.status)) {
        throw new HttpError(409, `Cannot change an order from ${current.status} to ${body.status}`);
      }

      const stamp = TIMESTAMP_FOR[body.status];
      await db.query(
        `UPDATE orders
            SET status = $2
              ${stamp ? `, ${stamp} = now()` : ""}
              ${body.status === "cancelled" ? ", cancel_reason = $3" : ""}
          WHERE id = $1`,
        body.status === "cancelled" ? [id, body.status, body.reason ?? null] : [id, body.status],
      );

      if (body.status === "cancelled") {
        // Return reserved stock.
        await db.query(
          `UPDATE menu_items m SET stock_quantity = m.stock_quantity + i.quantity
             FROM order_items i
            WHERE i.order_id = $1 AND m.id = i.menu_item_id`,
          [id],
        );
      }

      if (body.status === "delivered" && current.rider_id) {
        const feeUsd =
          current.exchange_rate_ssp_per_usd > 0
            ? current.delivery_fee_ssp / current.exchange_rate_ssp_per_usd
            : 0;
        const netUsd = riderEarningsUsd(feeUsd, current.commission_rate, current.tip_usd);
        const netSsp = Math.round(netUsd * current.exchange_rate_ssp_per_usd * 100) / 100;

        await db.query("INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [
          current.rider_id,
        ]);
        await db.query(
          "UPDATE wallets SET usd_balance = usd_balance + $2, ssp_balance = ssp_balance + $3, updated_at = now() WHERE user_id = $1",
          [current.rider_id, netUsd, netSsp],
        );
        await db.query(
          `INSERT INTO earnings_history (rider_id, order_id, net_earnings_ssp, net_earnings_usd, tip_ssp, tip_usd)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT DO NOTHING`,
          [
            current.rider_id,
            id,
            Math.round(netSsp * 100) / 100,
            netUsd,
            Math.round(current.tip_usd * current.exchange_rate_ssp_per_usd * 100) / 100,
            current.tip_usd,
          ],
        );
        await db.query(
          `INSERT INTO transactions (user_id, type, amount_ssp, amount_usd, currency_used, status, description)
           VALUES ($1, 'order_payment', $2, $3, 'usd', 'completed', $4)`,
          [current.customer_id, current.total_ssp, current.total_usd, `Cash order ${id}`],
        );
        await awardPoints(db, current.customer_id, pointsForFare(current.total_usd), "order", id);
        await awardPoints(db, current.rider_id, pointsForEarnings(netUsd), "delivery", id);
      }

      return {
        restaurant_id: current.restaurant_id,
        customer_id: current.customer_id,
        rider_id: current.rider_id,
      };
    });

    const text =
      ORDER_STATUS_TEXT[body.status] ??
      `Your order status changed to ${body.status.replace(/_/g, " ")}.`;
    const recipients = new Set<string>();
    if (session.id !== part.customer_id) recipients.add(part.customer_id);
    if (session.id !== part.restaurant_id && (body.status === "cancelled" || body.status === "delivered")) {
      recipients.add(part.restaurant_id);
    }
    await Promise.all(
      [...recipients].map((uid) =>
        notify(uid, { title: "Order update", body: text, kind: "order_update", data: { order_id: id } }),
      ),
    );
    return ok({ id, status: await readStatus(id) });
  } catch (err) {
    return failFromError(err, "order status");
  }
}

function assertMayMove(
  s: Session,
  order: { restaurant_id: string; customer_id: string; rider_id: string | null; status: string },
  target: string,
) {
  if (s.role === "restaurant") {
    if (order.restaurant_id !== s.id) throw new HttpError(403, "This is not your restaurant's order");
    if (target === "out_for_delivery" || target === "delivered") {
      throw new HttpError(403, "Restaurants cannot mark an order as delivered");
    }
    return;
  }
  if (s.role === "customer") {
    if (order.customer_id !== s.id) throw new HttpError(403, "This is not your order");
    if (target !== "cancelled") throw new HttpError(403, "Customers can only cancel orders");
    if (!["pending", "confirmed"].includes(order.status)) {
      throw new HttpError(409, "This order can no longer be cancelled");
    }
    return;
  }
  if (s.role === "rider") {
    if (order.rider_id !== s.id) throw new HttpError(403, "This order is not assigned to you");
    if (target !== "delivered") throw new HttpError(403, "Riders can only mark an order as delivered");
    return;
  }
}

async function readStatus(id: string): Promise<string | null> {
  const row = await queryOne<{ status: string }>("SELECT status FROM orders WHERE id = $1", [id]);
  return row?.status ?? null;
}
