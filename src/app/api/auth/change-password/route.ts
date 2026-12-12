import bcrypt from "bcryptjs";
import { queryOne } from "@/lib/db";
import { requireSession, signToken } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validation";
import { hitLimit } from "@/lib/rateLimit";

/**
 * Change the signed-in user's password. Other sessions are signed out
 * (their tokens predate password_changed_at), and this device gets a new token.
 */
export async function POST(req: Request) {
  const session = await requireSession(req);
  if (isResponse(session)) return session;

  if (!hitLimit(`change-password:${session.id}`, 5, 15 * 60 * 1000)) {
    return fail(429, "Too many attempts. Try again in a few minutes.");
  }

  const body = await parseBody(req, changePasswordSchema);
  if (isResponse(body)) return body;

  try {
    const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [session.id]);
    if (!row || !(await bcrypt.compare(body.current_password, row.password_hash))) {
      return fail(422, "Your current password is not correct");
    }
    if (body.current_password === body.new_password) {
      return fail(422, "Choose a password you have not used here before");
    }
    const hash = await bcrypt.hash(body.new_password, 12);
    // Truncate to the second: JWT iat has one-second precision, and the new
    // token issued below must not predate the change.
    await queryOne(
      "UPDATE users SET password_hash = $2, password_changed_at = date_trunc('second', now()) WHERE id = $1",
      [session.id, hash],
    );
    return ok({ token: signToken(session.id, session.role) });
  } catch (err) {
    return serverError("change password", err);
  }
}
