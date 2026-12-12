import { query, queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { ok, serverError, isResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Admin: platform analytics — users, orders, commission and payouts. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  try {
    const [users, orders, orderMoney, payouts, pendingOrders] = await Promise.all([
      query<{ role: string; count: string }>(
        `SELECT role, COUNT(*)::text AS count FROM users GROUP BY role`,
      ),
      query<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text AS count FROM orders GROUP BY status`,
      ),
      queryOne<{ delivered: string; gmv_usd: number; delivery_fees_usd: number; commission_usd: number }>(
        `SELECT COUNT(*)::text AS delivered,
                COALESCE(SUM(total_usd), 0)::float8 AS gmv_usd,
                COALESCE(SUM(delivery_fee_ssp / NULLIF(exchange_rate_ssp_per_usd, 0)), 0)::float8 AS delivery_fees_usd,
                COALESCE(SUM(delivery_fee_ssp / NULLIF(exchange_rate_ssp_per_usd, 0) * commission_rate), 0)::float8 AS commission_usd
           FROM orders WHERE status = 'delivered'`,
      ),
      queryOne<{ pending: string; pending_usd: number; settled: string; settled_usd: number }>(
        `SELECT
           COUNT(*) FILTER (WHERE status = 'pending')::text AS pending,
           COALESCE(SUM(amount_usd) FILTER (WHERE status = 'pending'), 0)::float8 AS pending_usd,
           COUNT(*) FILTER (WHERE status = 'completed')::text AS settled,
           COALESCE(SUM(amount_usd) FILTER (WHERE status = 'completed'), 0)::float8 AS settled_usd
         FROM transactions WHERE type = 'payout'`,
      ),
      queryOne<{ open: string }>(
        `SELECT COUNT(*)::text AS open FROM orders WHERE status IN ('pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery')`,
      ),
    ]);

    // Today, the last 14 days, and things that need someone to act.
    const [today, daily, attention, riders, newUsers] = await Promise.all([
      queryOne<{ orders: number; delivered: number; cancelled: number; gmv_usd: number; commission_usd: number }>(
        `SELECT COUNT(*)::int AS orders,
                COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered,
                COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
                COALESCE(SUM(total_usd) FILTER (WHERE status = 'delivered'), 0)::float8 AS gmv_usd,
                COALESCE(SUM(delivery_fee_ssp / NULLIF(exchange_rate_ssp_per_usd, 0) * commission_rate)
                         FILTER (WHERE status = 'delivered'), 0)::float8 AS commission_usd
           FROM orders WHERE created_at >= date_trunc('day', now())`,
      ),
      query<{ day: string; orders: number; delivered: number; gmv_usd: number }>(
        `SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
                COUNT(o.id)::int AS orders,
                COUNT(o.id) FILTER (WHERE o.status = 'delivered')::int AS delivered,
                COALESCE(SUM(o.total_usd) FILTER (WHERE o.status = 'delivered'), 0)::float8 AS gmv_usd
           FROM generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') AS d(day)
           LEFT JOIN orders o ON o.created_at >= d.day AND o.created_at < d.day + interval '1 day'
          GROUP BY d.day ORDER BY d.day`,
      ),
      queryOne<{ stale_pending: number; unclaimed_ready: number; long_delivery: number; restaurants_no_location: number }>(
        `SELECT
           (SELECT COUNT(*) FROM orders WHERE status = 'pending' AND created_at < now() - interval '15 minutes')::int AS stale_pending,
           (SELECT COUNT(*) FROM orders WHERE status = 'ready_for_pickup' AND COALESCE(ready_at, created_at) < now() - interval '15 minutes')::int AS unclaimed_ready,
           (SELECT COUNT(*) FROM orders WHERE status = 'out_for_delivery' AND picked_up_at < now() - interval '60 minutes')::int AS long_delivery,
           (SELECT COUNT(*) FROM restaurant_profiles rp JOIN users u ON u.id = rp.user_id
             WHERE u.is_active AND (rp.latitude IS NULL OR rp.longitude IS NULL))::int AS restaurants_no_location`,
      ),
      queryOne<{ online: number }>(
        `SELECT COUNT(*)::int AS online FROM rider_profiles rp JOIN users u ON u.id = rp.user_id WHERE rp.is_online AND u.is_active`,
      ),
      queryOne<{ week: number }>(`SELECT COUNT(*)::int AS week FROM users WHERE created_at >= now() - interval '7 days'`),
    ]);

    const toMap = (rows: Array<{ [k: string]: string }>, key: string) =>
      Object.fromEntries(rows.map((r) => [r[key], Number(r.count)]));

    return ok({
      users: {
        by_role: toMap(users, "role"),
        total: users.reduce((sum, r) => sum + Number(r.count), 0),
      },
      orders: {
        by_status: toMap(orders, "status"),
        total: orders.reduce((sum, r) => sum + Number(r.count), 0),
        delivered: Number(orderMoney?.delivered ?? 0),
        gmv_usd: orderMoney?.gmv_usd ?? 0,
        delivery_fees_usd: Math.round((orderMoney?.delivery_fees_usd ?? 0) * 100) / 100,
        commission_usd: Math.round((orderMoney?.commission_usd ?? 0) * 100) / 100,
        active: Number(pendingOrders?.open ?? 0),
      },
      today: {
        orders: today?.orders ?? 0,
        delivered: today?.delivered ?? 0,
        cancelled: today?.cancelled ?? 0,
        gmv_usd: Math.round((today?.gmv_usd ?? 0) * 100) / 100,
        commission_usd: Math.round((today?.commission_usd ?? 0) * 100) / 100,
      },
      daily,
      attention: attention ?? { stale_pending: 0, unclaimed_ready: 0, long_delivery: 0, restaurants_no_location: 0 },
      riders_online: riders?.online ?? 0,
      new_users_week: newUsers?.week ?? 0,
      payouts: {
        pending: Number(payouts?.pending ?? 0),
        pending_usd: payouts?.pending_usd ?? 0,
        settled: Number(payouts?.settled ?? 0),
        settled_usd: payouts?.settled_usd ?? 0,
      },
    });
  } catch (err) {
    return serverError("admin analytics", err);
  }
}
