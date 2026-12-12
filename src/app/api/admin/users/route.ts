import bcrypt from "bcryptjs";
import { query, queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { likeTerm, paging } from "@/lib/admin";
import { normalizeEmail } from "@/lib/identity";
import { z } from "zod";

export const dynamic = "force-dynamic";

const ROLES = ["customer", "rider", "restaurant", "admin"];

/** Admin: search users by name, email or phone; filter by role and active state. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const url = new URL(req.url);
  const { limit, page, offset } = paging(url, 50, 100);
  const role = url.searchParams.get("role");
  const state = url.searchParams.get("state");
  const term = likeTerm(url.searchParams.get("q"));

  const where: string[] = [];
  const params: unknown[] = [];
  if (role && ROLES.includes(role)) {
    params.push(role);
    where.push(`u.role = $${params.length}`);
  }
  if (state === "active") where.push("u.is_active");
  if (state === "inactive") where.push("NOT u.is_active");
  if (term) {
    params.push(term);
    const p = `$${params.length}`;
    where.push(`(u.full_name ILIKE ${p} OR COALESCE(u.email, '') ILIKE ${p} OR COALESCE(u.phone, '') ILIKE ${p})`);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  try {
    const [users, total, counts] = await Promise.all([
      query(
        `SELECT u.id, u.email, u.phone, u.full_name, u.role, u.is_active, u.created_at, u.last_login_at,
                COALESCE(w.usd_balance, 0)::float8 AS usd_balance,
                (SELECT COUNT(*)::int FROM orders o
                  WHERE o.customer_id = u.id OR o.rider_id = u.id OR o.restaurant_id = u.id) AS order_count
           FROM users u
           LEFT JOIN wallets w ON w.user_id = u.id
           ${clause}
          ORDER BY u.created_at DESC
          LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      queryOne<{ count: number }>(`SELECT COUNT(*)::int AS count FROM users u ${clause}`, params),
      query<{ role: string; count: number }>("SELECT role, COUNT(*)::int AS count FROM users GROUP BY role"),
    ]);
    const count = total?.count ?? 0;
    return ok({
      users,
      counts: Object.fromEntries(counts.map((c) => [c.role, c.count])),
      pagination: { total: count, page, limit, total_pages: Math.max(1, Math.ceil(count / limit)) },
    });
  } catch (err) {
    return serverError("admin users list", err);
  }
}

const createAdminSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12).max(200),
});

/** Admin: create another admin account. Admins cannot self-register. */
export async function POST(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const body = await parseBody(req, createAdminSchema);
  if (isResponse(body)) return body;

  try {
    const email = normalizeEmail(body.email);
    if (await queryOne("SELECT 1 FROM users WHERE email = $1", [email])) {
      return fail(409, "An account with this email already exists");
    }
    const hash = await bcrypt.hash(body.password, 12);
    const user = await queryOne(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'admin')
       RETURNING id, email, phone, full_name, role, is_active, created_at`,
      [email, hash, body.full_name],
    );
    return ok({ user }, 201);
  } catch (err) {
    return serverError("admin create admin", err);
  }
}
