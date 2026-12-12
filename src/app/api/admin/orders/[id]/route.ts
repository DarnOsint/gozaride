import { withTx } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, failFromError, HttpError, isResponse } from "@/lib/http";
import { notify } from "@/lib/push";
import { UUID_RE } from "@/lib/admin";
import { z } from "zod";

const schema = z.object({
  action: z.enum(["cancel", "unassign"]),
  reason: z.string().trim().min(3).max(300),
});

const ACTIVE = ["pending", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery"];

/**
 * Admin interventions on a live order.
 * cancel: stop any active order, return its stock, and tell everyone involved.
 * unassign: take an order back from a rider who cannot finish it, so another rider can collect it.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(404, "Order not found");

  const body = await parseBody(req, schema);
  if (isResponse(body)) return body;

  try {
    const order = await withTx(async (db) => {
      const current = (
        await db.query<{ status: string; customer_id: string; restaurant_id: string; rider_id: string | null }>(
          "SELECT status, customer_id, restaurant_id, rider_id FROM orders WHERE id = $1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!current) throw new HttpError(404, "Order not found");

      if (body.action === "cancel") {
        if (!ACTIVE.includes(current.status)) throw new HttpError(409, `A ${current.status} order cannot be cancelled`);
        await db.query(
          "UPDATE orders SET status = 'cancelled', cancelled_at = now(), cancel_reason = $2 WHERE id = $1",
          [id, `Cancelled by Gozaride: ${body.reason}`],
        );
        await db.query(
          `UPDATE menu_items m SET stock_quantity = m.stock_quantity + i.quantity
             FROM order_items i
            WHERE i.order_id = $1 AND m.id = i.menu_item_id`,
          [id],
        );
      } else {
        if (current.status !== "out_for_delivery" || !current.rider_id) {
          throw new HttpError(409, "Only an order out for delivery has a rider to take it back from");
        }
        await db.query(
          "UPDATE orders SET status = 'ready_for_pickup', rider_id = NULL, picked_up_at = NULL WHERE id = $1",
          [id],
        );
      }
      return current;
    });

    const data = { order_id: id };
    if (body.action === "cancel") {
      const text = `Your order was cancelled by Gozaride support. ${body.reason}`;
      const people = [order.customer_id, order.restaurant_id, order.rider_id].filter((u): u is string => Boolean(u));
      await Promise.all(people.map((uid) => notify(uid, { title: "Order cancelled", body: text.slice(0, 500), kind: "order_update", data })));
    } else {
      await Promise.all([
        notify(order.rider_id!, {
          title: "Delivery reassigned",
          body: `Gozaride support took this delivery back. ${body.reason}`.slice(0, 500),
          kind: "order_update",
          data,
        }),
        notify(order.customer_id, {
          title: "Finding you a new rider",
          body: "Your order is waiting for another rider to collect it.",
          kind: "order_update",
          data,
        }),
      ]);
    }
    return ok({ id, action: body.action });
  } catch (err) {
    return failFromError(err, "admin order action");
  }
}
