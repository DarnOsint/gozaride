import { query, queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { UUID_RE } from "@/lib/admin";
import { z } from "zod";

const toggleSchema = z.object({ is_active: z.boolean() });

/** Admin: deactivate or reactivate an account. Deactivated users are signed out on their next request. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(404, "User not found");
  const body = await parseBody(req, toggleSchema);
  if (isResponse(body)) return body;

  if (!body.is_active && id === session.id) return fail(409, "You cannot deactivate your own account");

  try {
    const target = await queryOne<{ role: string }>("SELECT role FROM users WHERE id = $1", [id]);
    if (!target) return fail(404, "User not found");
    if (!body.is_active && target.role === "admin") {
      const others = await queryOne<{ count: number }>(
        "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active AND id <> $1",
        [id],
      );
      if (!others?.count) return fail(409, "Keep at least one active admin");
    }
    if (!body.is_active && target.role === "rider") {
      const busy = await queryOne("SELECT 1 FROM orders WHERE rider_id = $1 AND status = 'out_for_delivery'", [id]);
      if (busy) return fail(409, "This rider has a delivery in progress. Take it back from them in Orders first.");
    }
    await query("UPDATE users SET is_active = $1 WHERE id = $2", [body.is_active, id]);
    if (!body.is_active && target.role === "rider") {
      await query("UPDATE rider_profiles SET is_online = false WHERE user_id = $1", [id]);
    }
    return ok({ id, is_active: body.is_active });
  } catch (err) {
    return serverError("admin toggle user", err);
  }
}
