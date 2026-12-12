import { query } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { fail, ok, serverError, isResponse } from "@/lib/http";
import { ORDER_SELECT } from "@/lib/orders";

/** Rider: restaurant orders that are ready for pickup and not yet taken. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["rider"]);
  if (isResponse(session)) return session;
  try {
    const rider = await query<{ is_online: boolean }>(
      "SELECT is_online FROM rider_profiles WHERE user_id = $1",
      [session.id],
    );
    if (!rider[0]?.is_online) return fail(409, "Go online to see delivery requests");
    const rows = await query<{ customer_phone?: string | null }>(
      `${ORDER_SELECT} WHERE o.status = 'ready_for_pickup' AND o.rider_id IS NULL
        ORDER BY o.ready_at ASC NULLS LAST, o.created_at ASC LIMIT 50`,
    );
    // Contact details are shared only once a rider has taken the order.
    return ok({ orders: rows.map((row) => ({ ...row, customer_phone: null })) });
  } catch (err) {
    return serverError("available orders", err);
  }
}
