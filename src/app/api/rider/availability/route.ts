import { query, queryOne } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseBody, fail, ok, serverError, isResponse } from "@/lib/http";
import { availabilitySchema } from "@/lib/validation";

/** Rider: current online state and vehicle details. */
export async function GET(req: Request) {
  const session = await requireSession(req, ["rider"]);
  if (isResponse(session)) return session;
  try {
    const rows = await query<{ is_online: boolean; vehicle_type: string | null; plate_number: string | null }>(
      "SELECT is_online, vehicle_type, plate_number FROM rider_profiles WHERE user_id = $1",
      [session.id],
    );
    return ok({ availability: rows[0] ?? { is_online: false, vehicle_type: null, plate_number: null } });
  } catch (err) {
    return serverError("rider availability get", err);
  }
}

/** Rider: go online or offline. Cannot go offline in the middle of a delivery. */
export async function POST(req: Request) {
  const session = await requireSession(req, ["rider"]);
  if (isResponse(session)) return session;

  const body = await parseBody(req, availabilitySchema);
  if (isResponse(body)) return body;

  try {
    if (!body.is_online) {
      const active = await queryOne(
        `SELECT 1 FROM orders WHERE rider_id = $1 AND status = 'out_for_delivery' LIMIT 1`,
        [session.id],
      );
      if (active) return fail(409, "Finish your current delivery before going offline");
    }
    const rows = await query<{ is_online: boolean; vehicle_type: string | null; plate_number: string | null }>(
      `INSERT INTO rider_profiles (user_id, is_online, vehicle_type, plate_number)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE
         SET is_online = EXCLUDED.is_online,
             vehicle_type = COALESCE(EXCLUDED.vehicle_type, rider_profiles.vehicle_type),
             plate_number = COALESCE(EXCLUDED.plate_number, rider_profiles.plate_number)
       RETURNING is_online, vehicle_type, plate_number`,
      [session.id, body.is_online, body.vehicle_type ?? null, body.plate_number ?? null],
    );
    return ok({ availability: rows[0] });
  } catch (err) {
    return serverError("rider availability", err);
  }
}
