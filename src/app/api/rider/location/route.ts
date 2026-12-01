import { query, queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, ok, serverError, isResponse } from "@/lib/http";
import { locationSchema } from "@/lib/validation";

/**
 * Rider: report GPS position. Updates the rider's last known location and, if
 * an order is out for delivery, appends a point to that order's track.
 */
export async function POST(req: Request) {
  const session = await requireSession(req, ["rider"]);
  if (isResponse(session)) return session;

  const body = await parseBody(req, locationSchema);
  if (isResponse(body)) return body;

  try {
    await query(
      `INSERT INTO rider_profiles (user_id, latitude, longitude, location_updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id) DO UPDATE
         SET latitude = EXCLUDED.latitude,
             longitude = EXCLUDED.longitude,
             location_updated_at = now()`,
      [session.id, body.latitude, body.longitude],
    );

    const active = await queryOne<{ id: string }>(
      `SELECT id FROM orders WHERE rider_id = $1 AND status = 'out_for_delivery' LIMIT 1`,
      [session.id],
    );
    if (active) {
      await query(
        `INSERT INTO delivery_locations (order_id, rider_id, latitude, longitude)
         VALUES ($1, $2, $3, $4)`,
        [active.id, session.id, body.latitude, body.longitude],
      );
    }
    return ok({ recorded: true, order_id: active?.id ?? null });
  } catch (err) {
    return serverError("rider location", err);
  }
}
