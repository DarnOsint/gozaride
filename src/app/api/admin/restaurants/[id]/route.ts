import { queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { notify } from "@/lib/push";
import { UUID_RE } from "@/lib/admin";
import { z } from "zod";

const schema = z.object({ is_open: z.boolean() });

/** Admin: open or close a restaurant for ordering (for example, after a complaint). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(404, "Restaurant not found");
  const body = await parseBody(req, schema);
  if (isResponse(body)) return body;

  try {
    const row = await queryOne<{ restaurant_name: string }>(
      "UPDATE restaurant_profiles SET is_open = $2 WHERE user_id = $1 RETURNING restaurant_name",
      [id, body.is_open],
    );
    if (!row) return fail(404, "Restaurant not found");
    await notify(id, {
      title: body.is_open ? "Your restaurant is open" : "Your restaurant was closed",
      body: body.is_open
        ? "Gozaride opened your restaurant. Customers can order again."
        : "Gozaride closed your restaurant for new orders. Contact support if this is unexpected.",
      kind: "info",
    });
    return ok({ id, is_open: body.is_open });
  } catch (err) {
    return serverError("admin restaurant toggle", err);
  }
}
