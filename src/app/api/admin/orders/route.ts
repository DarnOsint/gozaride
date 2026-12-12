import { query } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { ok, failFromError, isResponse } from "@/lib/http";
import { ORDER_SELECT } from "@/lib/orders";
import { likeTerm, paging } from "@/lib/admin";

export const dynamic = "force-dynamic";

const ACTIVE = ["pending", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery"];
const STATUSES = [...ACTIVE, "delivered", "cancelled"];

/**
 * Admin: search every order. ?status= one status or "active"; ?q= matches the
 * order id, customer, rider, restaurant or delivery address.
 */
export async function GET(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const url = new URL(req.url);
  const { limit, page, offset } = paging(url, 30, 100);
  const status = url.searchParams.get("status");
  const term = likeTerm(url.searchParams.get("q"));

  const where: string[] = [];
  const params: unknown[] = [];
  if (status === "active") {
    params.push(ACTIVE);
    where.push(`o.status = ANY($${params.length})`);
  } else if (status && STATUSES.includes(status)) {
    params.push(status);
    where.push(`o.status = $${params.length}`);
  }
  if (term) {
    params.push(term);
    const p = `$${params.length}`;
    where.push(
      `(o.id::text ILIKE ${p} OR cu.full_name ILIKE ${p} OR COALESCE(ru.full_name, '') ILIKE ${p}
        OR COALESCE(sp.restaurant_name, '') ILIKE ${p} OR o.delivery_address ILIKE ${p})`,
    );
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  try {
    const [orders, totals, counts] = await Promise.all([
      query(`${ORDER_SELECT} ${clause} ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [
        ...params,
        limit,
        offset,
      ]),
      query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
           FROM orders o
           JOIN users cu ON cu.id = o.customer_id
           LEFT JOIN users ru ON ru.id = o.rider_id
           LEFT JOIN restaurant_profiles sp ON sp.user_id = o.restaurant_id
           ${clause}`,
        params,
      ),
      query<{ status: string; count: number }>(`SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status`),
    ]);
    const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.count]));
    const total = totals[0]?.total ?? 0;
    return ok({
      orders,
      counts: { ...byStatus, active: ACTIVE.reduce((sum, s) => sum + (byStatus[s] ?? 0), 0) },
      pagination: { total, page, limit, total_pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return failFromError(err, "admin orders");
  }
}
