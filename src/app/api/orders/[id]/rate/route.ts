import { withTx } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, failFromError, HttpError, isResponse } from "@/lib/http";
import { ratingSchema } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Customer: rate the rider and/or restaurant on a delivered order, and leave
 * a cash tip for the rider. Cash tips are recorded for the rider's ledger.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["customer"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, "Order not found");

  const body = await parseBody(req, ratingSchema);
  if (isResponse(body)) return body;

  try {
    await withTx(async (db) => {
      const order = (
        await db.query<{
          status: string;
          customer_id: string;
          restaurant_id: string;
          rider_id: string | null;
          exchange_rate_ssp_per_usd: number;
        }>(
          `SELECT status, customer_id, restaurant_id, rider_id,
                  exchange_rate_ssp_per_usd::float8 AS exchange_rate_ssp_per_usd
             FROM orders WHERE id = $1 FOR UPDATE`,
          [id],
        )
      ).rows[0];
      if (!order) throw new HttpError(404, "Order not found");
      if (order.customer_id !== session.id) throw new HttpError(403, "This is not your order");
      if (order.status !== "delivered") throw new HttpError(409, "You can rate an order after it is delivered");

      const tipUsd = Math.round((body.tip_usd ?? 0) * 100) / 100;
      if (tipUsd > 0 && order.rider_id) {
        const tipSsp = Math.round(tipUsd * order.exchange_rate_ssp_per_usd * 100) / 100;
        await db.query("UPDATE orders SET tip_usd = tip_usd + $2 WHERE id = $1", [id, tipUsd]);
        await db.query("INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [
          order.rider_id,
        ]);
        await db.query(
          "UPDATE wallets SET usd_balance = usd_balance + $2, ssp_balance = ssp_balance + $3, updated_at = now() WHERE user_id = $1",
          [order.rider_id, tipUsd, tipSsp],
        );
        await db.query(
          `UPDATE earnings_history
              SET tip_usd = tip_usd + $2, tip_ssp = tip_ssp + $3
            WHERE order_id = $1`,
          [id, tipUsd, tipSsp],
        );
        await db.query(
          `INSERT INTO transactions (user_id, type, amount_ssp, amount_usd, currency_used, status, description)
           VALUES ($1, 'bonus', $2, $3, 'usd', 'completed', $4)`,
          [order.rider_id, tipSsp, tipUsd, `Tip for order ${id}`],
        );
      }

      if (body.rider_stars && order.rider_id) {
        await addRating(db, id, session.id, order.rider_id, body.rider_stars, body.comment);
      }
      if (body.restaurant_stars) {
        await addRating(db, id, session.id, order.restaurant_id, body.restaurant_stars, body.comment);
      }
    });

    return ok({ rated: true });
  } catch (err) {
    return failFromError(err, "rate order");
  }
}

async function addRating(
  db: { query: (text: string, params?: unknown[]) => Promise<{ rowCount: number | null }> },
  orderId: string,
  raterId: string,
  rateeId: string,
  stars: number,
  comment?: string,
) {
  const inserted = await db.query(
    `INSERT INTO ratings (order_id, rater_id, ratee_id, stars, comment)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING`,
    [orderId, raterId, rateeId, stars, comment ?? null],
  );
  if (!inserted.rowCount) return;

  await db.query(
    `UPDATE rider_profiles rp
        SET rating_avg = s.avg, rating_count = s.cnt
       FROM (SELECT ROUND(AVG(stars)::numeric, 2) AS avg, COUNT(*)::int AS cnt
               FROM ratings WHERE ratee_id = $1) s
      WHERE rp.user_id = $1`,
    [rateeId],
  );
  await db.query(
    `UPDATE restaurant_profiles rp
        SET rating_avg = s.avg, rating_count = s.cnt
       FROM (SELECT ROUND(AVG(stars)::numeric, 2) AS avg, COUNT(*)::int AS cnt
               FROM ratings WHERE ratee_id = $1) s
      WHERE rp.user_id = $1`,
    [rateeId],
  );
}
