import { queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { profileUpdateSchema } from "@/lib/validation";
import { normalizePhone } from "@/lib/identity";
import type { Session } from "@/lib/auth";

export async function GET(req: Request) {
  const session = await requireSession(req);
  if (isResponse(session)) return session;
  try {
    return ok({ user: session });
  } catch (err) {
    return serverError("me", err);
  }
}

/** Update the signed-in user's name, phone and preferred currency. */
export async function PATCH(req: Request) {
  const session = await requireSession(req);
  if (isResponse(session)) return session;

  const body = await parseBody(req, profileUpdateSchema);
  if (isResponse(body)) return body;

  const phone = body.phone === undefined ? session.phone : body.phone === "" ? null : normalizePhone(body.phone);
  if (!phone && !session.email) return fail(422, "Keep a phone number: it is how you sign in");

  try {
    if (phone) {
      const taken = await queryOne(
        `SELECT 1 FROM users
          WHERE id <> $1 AND phone IS NOT NULL
            AND right(regexp_replace(phone, '\\D', '', 'g'), 9) = right(regexp_replace($2, '\\D', '', 'g'), 9)`,
        [session.id, phone],
      );
      if (taken) return fail(409, "Another account already uses this phone number");
    }
    const user = await queryOne<Session>(
      `UPDATE users SET full_name = $2, phone = $3, default_currency = $4
        WHERE id = $1
        RETURNING id, email, phone, full_name, role, default_currency`,
      [session.id, body.full_name, phone, body.default_currency],
    );
    return ok({ user });
  } catch (err) {
    return serverError("me update", err);
  }
}
