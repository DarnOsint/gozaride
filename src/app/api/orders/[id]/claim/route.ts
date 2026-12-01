import { withTx } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { fail, ok, failFromError, HttpError, isResponse } from "@/lib/http";
import { notify } from "@/lib/push";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rider: take a ready order for delivery. One delivery at a time per rider. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["rider"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, "Order not found");

  try {
    const part = await withTx(async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [session.id]);

      const rider = (
        await db.query<{ is_online: boolean }>(
          "SELECT is_online FROM rider_profiles WHERE user_id = $1",
          [session.id],
        )
      ).rows[0];
      if (!rider?.is_online) throw new HttpError(409, "Go online before taking deliveries");

      const busy = await db.query(
        `SELECT 1 FROM orders WHERE rider_id = $1 AND status = 'out_for_delivery' LIMIT 1`,
        [session.id],
      );
      if (busy.rowCount) throw new HttpError(409, "Finish your current delivery first");

      const claimed = await db.query<{ customer_id: string; restaurant_id: string }>(
        `UPDATE orders
            SET rider_id = $2, status = 'out_for_delivery', picked_up_at = now()
          WHERE id = $1 AND status = 'ready_for_pickup' AND rider_id IS NULL
          RETURNING customer_id, restaurant_id`,
        [id, session.id],
      );
      if (!claimed.rowCount) throw new HttpError(409, "This order is no longer available");
      return claimed.rows[0];
    });

    await Promise.all([
      notify(part.customer_id, {
        title: "Rider on the way",
        body: "A rider picked up your order and is heading to you.",
        kind: "order_update",
        data: { order_id: id },
      }),
      notify(part.restaurant_id, {
        title: "Order collected",
        body: "A rider collected an order for delivery.",
        kind: "order_update",
        data: { order_id: id },
      }),
    ]);
    return ok({ id, status: "out_for_delivery" });
  } catch (err) {
    return failFromError(err, "claim order");
  }
}
