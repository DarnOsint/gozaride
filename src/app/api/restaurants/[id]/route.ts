import { query, queryOne } from "@/lib/db";
import { fail, ok, serverError } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Public: one restaurant profile plus its active menu. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, "Restaurant not found");

  try {
    const restaurant = await queryOne(
      `SELECT u.id,
              rp.restaurant_name,
              rp.address,
              rp.latitude::float8 AS latitude,
              rp.longitude::float8 AS longitude,
              rp.is_open,
              rp.rating_avg::float8 AS rating_avg,
              rp.rating_count
         FROM restaurant_profiles rp
         JOIN users u ON u.id = rp.user_id
        WHERE u.id = $1 AND u.role = 'restaurant' AND u.is_active`,
      [id],
    );
    if (!restaurant) return fail(404, "Restaurant not found");

    const menuItems = await query(
      `SELECT id, name, description, price_usd::float8 AS price_usd,
              price_ssp::float8 AS price_ssp, category, image_url, stock_quantity
         FROM menu_items
        WHERE restaurant_id = $1 AND is_active AND stock_quantity > 0
        ORDER BY category, name`,
      [id],
    );

    return ok({ restaurant, menu_items: menuItems });
  } catch (err) {
    return serverError("get restaurant", err);
  }
}
