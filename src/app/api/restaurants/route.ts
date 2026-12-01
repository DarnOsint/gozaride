import { query } from "@/lib/db";
import { ok, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Public: restaurants taking orders, best rated first. */
export async function GET() {
  try {
    const rows = await query(
      `SELECT u.id,
              rp.restaurant_name,
              rp.address,
              rp.latitude::float8 AS latitude,
              rp.longitude::float8 AS longitude,
              rp.is_open,
              rp.rating_avg::float8 AS rating_avg,
              rp.rating_count,
              (SELECT COUNT(*)::int FROM menu_items m
                WHERE m.restaurant_id = u.id AND m.is_active) AS menu_count
         FROM restaurant_profiles rp
         JOIN users u ON u.id = rp.user_id
        WHERE u.role = 'restaurant' AND u.is_active
        ORDER BY rp.is_open DESC, rp.rating_avg DESC, rp.restaurant_name ASC
        LIMIT 100`,
    );
    return ok({ restaurants: rows });
  } catch (err) {
    return serverError("list restaurants", err);
  }
}
