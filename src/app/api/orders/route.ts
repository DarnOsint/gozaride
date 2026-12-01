import { query, queryOne, withTx } from "@/lib/db";
import { requireSession, type Session } from "@/lib/auth";
import { parseBody, ok, failFromError, HttpError, isResponse } from "@/lib/http";
import { orderSchema } from "@/lib/validation";
import { distanceKm, deliveryFeeUsd, toSspAmount } from "@/lib/orderTransitions";
import { ORDER_SELECT } from "@/lib/orders";
import { notify } from "@/lib/push";

/**
 * Customer: place a cash-on-delivery order from one restaurant. Stock is
 * checked and reserved in the same transaction; payment is collected by the
 * rider when the food is delivered.
 */
export async function POST(req: Request) {
  const session = await requireSession(req, ["customer"]);
  if (isResponse(session)) return session;

  const body = await parseBody(req, orderSchema);
  if (isResponse(body)) return body;

  try {
    const orderId = await withTx(async (db) => {
      const rate = (
        await db.query<{ ssp_per_usd: number }>(
          "SELECT ssp_per_usd::float8 AS ssp_per_usd FROM currency_rates ORDER BY set_at DESC, id DESC LIMIT 1",
        )
      ).rows[0];
      if (!rate) throw new HttpError(503, "Orders are unavailable until an admin sets the exchange rate");

      const menuItemIds = body.items.map((i) => i.menu_item_id);
      const menuItems = (
        await db.query<{
          id: string;
          restaurant_id: string;
          price_usd: number;
          stock_quantity: number;
          is_active: boolean;
          name: string;
        }>(
          `SELECT id, restaurant_id, price_usd::float8 AS price_usd, stock_quantity, is_active, name
             FROM menu_items WHERE id = ANY($1::uuid[]) FOR UPDATE`,
          [menuItemIds],
        )
      ).rows;

      if (menuItems.length !== new Set(menuItemIds).size) {
        throw new HttpError(422, "One or more menu items no longer exist");
      }
      if (menuItems.some((m) => m.restaurant_id !== body.restaurant_id)) {
        throw new HttpError(422, "All items must come from the same restaurant");
      }

      const restaurant = (
        await db.query<{
          is_open: boolean;
          address: string | null;
          latitude: number | null;
          longitude: number | null;
        }>(
          `SELECT is_open, address, latitude::float8 AS latitude, longitude::float8 AS longitude
             FROM restaurant_profiles WHERE user_id = $1`,
          [body.restaurant_id],
        )
      ).rows[0];
      if (!restaurant) throw new HttpError(404, "Restaurant not found");
      if (!restaurant.is_open) throw new HttpError(409, "This restaurant is closed right now");
      if (restaurant.latitude === null || restaurant.longitude === null) {
        throw new HttpError(409, "This restaurant has not set its location yet");
      }

      let subtotalUsd = 0;
      const lines: Array<{
        menu_item_id: string;
        quantity: number;
        unit_usd: number;
        line_usd: number;
        unit_ssp: number;
        line_ssp: number;
      }> = [];

      for (const item of body.items) {
        const m = menuItems.find((x) => x.id === item.menu_item_id)!;
        if (!m.is_active) throw new HttpError(409, `${m.name} is no longer available`);
        if (m.stock_quantity < item.quantity) {
          throw new HttpError(409, `Only ${m.stock_quantity} of ${m.name} left`);
        }
        const lineUsd = Math.round(m.price_usd * item.quantity * 100) / 100;
        subtotalUsd += lineUsd;
        lines.push({
          menu_item_id: m.id,
          quantity: item.quantity,
          unit_usd: m.price_usd,
          line_usd: lineUsd,
          unit_ssp: toSspAmount(m.price_usd, rate.ssp_per_usd),
          line_ssp: toSspAmount(lineUsd, rate.ssp_per_usd),
        });
      }
      subtotalUsd = Math.round(subtotalUsd * 100) / 100;

      const km = distanceKm(
        { lat: restaurant.latitude, lng: restaurant.longitude },
        { lat: body.delivery_lat, lng: body.delivery_lng },
      );
      const feeUsd = deliveryFeeUsd(km);
      const totalUsd = Math.round((subtotalUsd + feeUsd) * 100) / 100;
      const subtotalSsp = toSspAmount(subtotalUsd, rate.ssp_per_usd);
      const feeSsp = toSspAmount(feeUsd, rate.ssp_per_usd);

      const order = (
        await db.query<{ id: string }>(
          `INSERT INTO orders (
             restaurant_id, customer_id, subtotal_ssp, delivery_fee_ssp, total_ssp, total_usd,
             exchange_rate_ssp_per_usd, pickup_address, pickup_lat, pickup_lng,
             delivery_address, delivery_lat, delivery_lng, notes
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
           RETURNING id`,
          [
            body.restaurant_id,
            session.id,
            subtotalSsp,
            feeSsp,
            Math.round((subtotalSsp + feeSsp) * 100) / 100,
            totalUsd,
            rate.ssp_per_usd,
            restaurant.address,
            restaurant.latitude,
            restaurant.longitude,
            body.delivery_address,
            body.delivery_lat,
            body.delivery_lng,
            body.notes ?? null,
          ],
        )
      ).rows[0];

      for (const line of lines) {
        await db.query(
          `INSERT INTO order_items
             (order_id, menu_item_id, quantity, unit_price_ssp, unit_price_usd, line_total_ssp, line_total_usd)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [order.id, line.menu_item_id, line.quantity, line.unit_ssp, line.unit_usd, line.line_ssp, line.line_usd],
        );
        const reserved = await db.query(
          "UPDATE menu_items SET stock_quantity = stock_quantity - $2 WHERE id = $1 AND stock_quantity >= $2",
          [line.menu_item_id, line.quantity],
        );
        if (!reserved.rowCount) throw new HttpError(409, "Stock changed while placing the order. Try again.");
      }

      return order.id;
    });

    const created = await queryOne(`${ORDER_SELECT} WHERE o.id = $1`, [orderId]);
    await notify(body.restaurant_id, {
      title: "New order",
      body: "You have a new cash-on-delivery order waiting to be confirmed.",
      kind: "order_new",
      data: { order_id: orderId },
    });
    return ok({ order: created }, 201);
  } catch (err) {
    return failFromError(err, "create order");
  }
}

/** List orders scoped to the caller: customers theirs, restaurants theirs, riders their deliveries, admins all. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["customer", "restaurant", "rider", "admin"]);
  if (isResponse(session)) return session;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const limitRaw = Number(url.searchParams.get("limit") ?? 20);
  const limit = Number.isInteger(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 20;

  const scoped = scopeFor(session);
  const where = [...scoped.where];
  const params: unknown[] = [...scoped.params];
  if (status) {
    params.push(status);
    where.push(`o.status = $${params.length}`);
  }
  params.push(limit);

  try {
    const rows = await query(
      `${ORDER_SELECT}
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
        ORDER BY o.created_at DESC
        LIMIT $${params.length}`,
      params,
    );
    return ok({ orders: rows });
  } catch (err) {
    return failFromError(err, "list orders");
  }
}

function scopeFor(session: Session): { where: string[]; params: unknown[] } {
  switch (session.role) {
    case "customer":
      return { where: ["o.customer_id = $1"], params: [session.id] };
    case "restaurant":
      return { where: ["o.restaurant_id = $1"], params: [session.id] };
    case "rider":
      return { where: ["o.rider_id = $1"], params: [session.id] };
    default:
      return { where: [], params: [] };
  }
}
