import { query, queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { fail, ok, serverError, isResponse } from "@/lib/http";
import { ORDER_SELECT } from "@/lib/orders";
import { UUID_RE } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Admin: one user with wallet, role profile, activity totals and recent orders. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(404, "User not found");

  try {
    const user = await queryOne<{ id: string; role: string }>(
      `SELECT u.id, u.email, u.phone, u.full_name, u.role, u.is_active, u.created_at, u.last_login_at,
              u.default_currency, u.referral_code,
              COALESCE(w.usd_balance, 0)::float8 AS usd_balance,
              COALESCE(w.ssp_balance, 0)::float8 AS ssp_balance,
              COALESCE(w.loyalty_points, 0)::int AS loyalty_points
         FROM users u LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.id = $1`,
      [id],
    );
    if (!user) return fail(404, "User not found");

    const column = user.role === "rider" ? "rider_id" : user.role === "restaurant" ? "restaurant_id" : "customer_id";
    const [stats, orders, profile] = await Promise.all([
      queryOne(
        `SELECT COUNT(*)::int AS orders,
                COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered,
                COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
                COALESCE(SUM(total_usd) FILTER (WHERE status = 'delivered'), 0)::float8 AS value_usd
           FROM orders WHERE ${column} = $1`,
        [id],
      ),
      user.role === "admin" ? Promise.resolve([]) : query(`${ORDER_SELECT} WHERE o.${column} = $1 ORDER BY o.created_at DESC LIMIT 10`, [id]),
      user.role === "rider"
        ? queryOne(
            `SELECT is_online, vehicle_type, plate_number, rating_avg::float8 AS rating_avg, rating_count,
                    location_updated_at FROM rider_profiles WHERE user_id = $1`,
            [id],
          )
        : user.role === "restaurant"
          ? queryOne(
              `SELECT restaurant_name, address, latitude, longitude, is_open,
                      rating_avg::float8 AS rating_avg, rating_count FROM restaurant_profiles WHERE user_id = $1`,
              [id],
            )
          : Promise.resolve(null),
    ]);
    return ok({ user, stats, orders, profile });
  } catch (err) {
    return serverError("admin user detail", err);
  }
}
