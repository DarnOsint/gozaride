import { query } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { ok, serverError, isResponse } from "@/lib/http";
import { likeTerm } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Admin: every restaurant with its menu size, sales, ratings and setup gaps. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const term = likeTerm(new URL(req.url).searchParams.get("q"));
  try {
    const restaurants = await query(
      `SELECT u.id, rp.restaurant_name, rp.address, rp.latitude, rp.longitude, rp.is_open,
              rp.rating_avg::float8 AS rating_avg, rp.rating_count,
              u.full_name AS owner_name, u.email, u.phone, u.is_active, u.created_at,
              (SELECT COUNT(*)::int FROM menu_items m WHERE m.restaurant_id = u.id AND m.is_active) AS menu_items,
              (SELECT COUNT(*)::int FROM menu_items m WHERE m.restaurant_id = u.id AND m.is_active AND m.stock_quantity = 0) AS sold_out,
              (SELECT COUNT(*)::int FROM orders o WHERE o.restaurant_id = u.id AND o.status = 'delivered') AS delivered,
              (SELECT COUNT(*)::int FROM orders o WHERE o.restaurant_id = u.id
                 AND o.status IN ('pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery')) AS active_orders,
              (SELECT COALESCE(SUM(o.subtotal_ssp / NULLIF(o.exchange_rate_ssp_per_usd, 0)), 0)::float8
                 FROM orders o WHERE o.restaurant_id = u.id AND o.status = 'delivered') AS sales_usd
         FROM restaurant_profiles rp
         JOIN users u ON u.id = rp.user_id
        ${term ? "WHERE rp.restaurant_name ILIKE $1 OR u.full_name ILIKE $1 OR COALESCE(rp.address, '') ILIKE $1" : ""}
        ORDER BY u.is_active DESC, rp.is_open DESC, rp.restaurant_name`,
      term ? [term] : [],
    );
    return ok({ restaurants });
  } catch (err) {
    return serverError("admin restaurants", err);
  }
}
