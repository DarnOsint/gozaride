import { queryOne } from "@/lib/db";
import { requireSession, type Session } from "@/lib/auth";
import { fail, ok, failFromError, isResponse } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type OrderRow = {
  status: string;
  customer_id: string;
  restaurant_id: string;
  rider_id: string | null;
  rider_name: string | null;
  pickup_lat: number;
  pickup_lng: number;
  pickup_address: string | null;
  delivery_lat: number;
  delivery_lng: number;
  delivery_address: string;
};

/** Live order tracking: pickup, destination and the rider's last known position. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession(req, ["customer", "restaurant", "rider", "admin"]);
  if (isResponse(session)) return session;

  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, "Order not found");

  try {
    const order = await queryOne<OrderRow>(
      `SELECT o.status, o.customer_id, o.restaurant_id, o.rider_id,
              ru.full_name AS rider_name,
              o.pickup_lat::float8 AS pickup_lat, o.pickup_lng::float8 AS pickup_lng,
              o.pickup_address,
              o.delivery_lat::float8 AS delivery_lat, o.delivery_lng::float8 AS delivery_lng,
              o.delivery_address
         FROM orders o
         LEFT JOIN users ru ON ru.id = o.rider_id
        WHERE o.id = $1`,
      [id],
    );
    if (!order || !canSee(order, session)) return fail(404, "Order not found");

    let riderLocation: { latitude: number; longitude: number; recorded_at: string } | null = null;
    if (order.rider_id) {
      riderLocation = await queryOne(
        `SELECT latitude::float8 AS latitude, longitude::float8 AS longitude, recorded_at
           FROM delivery_locations
          WHERE order_id = $1
          ORDER BY recorded_at DESC
          LIMIT 1`,
        [id],
      );
      if (!riderLocation) {
        riderLocation = await queryOne(
          `SELECT latitude::float8 AS latitude, longitude::float8 AS longitude,
                  location_updated_at AS recorded_at
             FROM rider_profiles
            WHERE user_id = $1 AND latitude IS NOT NULL AND longitude IS NOT NULL`,
          [order.rider_id],
        );
      }
    }

    return ok({
      status: order.status,
      rider_id: order.rider_id,
      rider_name: order.rider_name,
      origin: { lat: order.pickup_lat, lng: order.pickup_lng, name: order.pickup_address },
      destination: { lat: order.delivery_lat, lng: order.delivery_lng, name: order.delivery_address },
      rider_location: riderLocation,
    });
  } catch (err) {
    return failFromError(err, "track order");
  }
}

function canSee(
  order: { customer_id: string; restaurant_id: string; rider_id: string | null },
  s: Session,
): boolean {
  if (s.role === "admin") return true;
  if (s.role === "customer") return order.customer_id === s.id;
  if (s.role === "restaurant") return order.restaurant_id === s.id;
  if (s.role === "rider") return order.rider_id === s.id;
  return false;
}
