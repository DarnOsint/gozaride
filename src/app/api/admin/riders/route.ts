import { query } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { ok, serverError, isResponse } from "@/lib/http";
import { likeTerm } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Admin: every rider with live status, current delivery, totals and wallet balance. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const term = likeTerm(new URL(req.url).searchParams.get("q"));
  try {
    const riders = await query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.created_at, u.last_login_at,
              COALESCE(rp.is_online, false) AS is_online, rp.vehicle_type, rp.plate_number,
              COALESCE(rp.rating_avg, 0)::float8 AS rating_avg, COALESCE(rp.rating_count, 0) AS rating_count,
              rp.location_updated_at,
              COALESCE(w.usd_balance, 0)::float8 AS usd_balance,
              (SELECT COUNT(*)::int FROM orders o WHERE o.rider_id = u.id AND o.status = 'delivered') AS delivered,
              (SELECT COALESCE(SUM(e.net_earnings_usd), 0)::float8 FROM earnings_history e WHERE e.rider_id = u.id) AS earned_usd,
              (SELECT o.id FROM orders o WHERE o.rider_id = u.id AND o.status = 'out_for_delivery' LIMIT 1) AS active_order_id
         FROM users u
         LEFT JOIN rider_profiles rp ON rp.user_id = u.id
         LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.role = 'rider' ${term ? "AND (u.full_name ILIKE $1 OR COALESCE(u.phone, '') ILIKE $1 OR COALESCE(rp.plate_number, '') ILIKE $1)" : ""}
        ORDER BY u.is_active DESC, COALESCE(rp.is_online, false) DESC, u.full_name`,
      term ? [term] : [],
    );
    return ok({ riders });
  } catch (err) {
    return serverError("admin riders", err);
  }
}
