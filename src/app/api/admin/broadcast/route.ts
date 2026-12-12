import { randomUUID } from "node:crypto";
import { query } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { notify } from "@/lib/push";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({
  audience: z.enum(["all", "customer", "rider", "restaurant"]),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(3).max(500),
});

const MAX_RECIPIENTS = 5000;
const BATCH = 25;

/** Admin: send an announcement to every active user, or to one role. */
export async function POST(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;

  const body = await parseBody(req, schema);
  if (isResponse(body)) return body;

  try {
    const users = await query<{ id: string }>(
      `SELECT id FROM users WHERE is_active AND role <> 'admin' ${body.audience === "all" ? "" : "AND role = $1"} LIMIT ${MAX_RECIPIENTS + 1}`,
      body.audience === "all" ? [] : [body.audience],
    );
    if (users.length === 0) return fail(409, "Nobody matches this audience yet");
    if (users.length > MAX_RECIPIENTS) return fail(413, `Announcements are limited to ${MAX_RECIPIENTS} people at a time`);

    const broadcastId = randomUUID();
    const data = { broadcast_id: broadcastId, audience: body.audience, sent_by: session.full_name };
    // Small batches keep push delivery from opening thousands of connections at once.
    for (let i = 0; i < users.length; i += BATCH) {
      await Promise.all(users.slice(i, i + BATCH).map((u) => notify(u.id, { title: body.title, body: body.body, kind: "broadcast", data })));
    }
    return ok({ sent: users.length, broadcast_id: broadcastId }, 201);
  } catch (err) {
    return serverError("admin broadcast", err);
  }
}

/** Admin: recent announcements with how many people received and read each. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["admin"]);
  if (isResponse(session)) return session;
  try {
    const broadcasts = await query(
      `SELECT data->>'broadcast_id' AS id, MIN(title) AS title, MIN(body) AS body,
              MIN(data->>'audience') AS audience, MIN(data->>'sent_by') AS sent_by,
              MIN(created_at) AS sent_at, COUNT(*)::int AS recipients,
              COUNT(read_at)::int AS read
         FROM notifications
        WHERE kind = 'broadcast'
        GROUP BY data->>'broadcast_id'
        ORDER BY MIN(created_at) DESC
        LIMIT 30`,
    );
    return ok({ broadcasts });
  } catch (err) {
    return serverError("admin broadcast list", err);
  }
}
