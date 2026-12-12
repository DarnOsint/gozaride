/**
 * Shared SELECT for food orders: customer, restaurant and rider names, the
 * line items as JSON, contact phones, whether the customer has rated it,
 * and the rider's earnings for that order.
 * Callers append a WHERE clause and ORDER/LIMIT.
 */
export const ORDER_SELECT = `
  SELECT
    o.id,
    o.restaurant_id,
    o.customer_id,
    o.rider_id,
    o.status,
    o.subtotal_ssp::float8 AS subtotal_ssp,
    o.delivery_fee_ssp::float8 AS delivery_fee_ssp,
    o.total_ssp::float8 AS total_ssp,
    o.total_usd::float8 AS total_usd,
    o.exchange_rate_ssp_per_usd::float8 AS exchange_rate_ssp_per_usd,
    o.commission_rate::float8 AS commission_rate,
    o.tip_usd::float8 AS tip_usd,
    o.delivery_address,
    o.delivery_lat::float8 AS delivery_lat,
    o.delivery_lng::float8 AS delivery_lng,
    o.pickup_address,
    o.pickup_lat::float8 AS pickup_lat,
    o.pickup_lng::float8 AS pickup_lng,
    o.notes,
    o.created_at,
    o.confirmed_at,
    o.ready_at,
    o.picked_up_at,
    o.delivered_at,
    o.cancelled_at,
    o.cancel_reason,
    cu.full_name AS customer_name,
    cu.phone AS customer_phone,
    ru.phone AS rider_phone,
    rsu.phone AS restaurant_phone,
    EXISTS (
      SELECT 1 FROM ratings rt WHERE rt.order_id = o.id AND rt.rater_id = o.customer_id
    ) AS customer_rated,
    ru.full_name AS rider_name,
    COALESCE(sp.restaurant_name, '') AS restaurant_name,
    ROUND(
      (o.delivery_fee_ssp / NULLIF(o.exchange_rate_ssp_per_usd, 0))
        * (1 - o.commission_rate) + o.tip_usd, 2
    )::float8 AS rider_earnings_usd,
    ROUND(
      (o.delivery_fee_ssp / NULLIF(o.exchange_rate_ssp_per_usd, 0))
        * (1 - o.commission_rate) * o.exchange_rate_ssp_per_usd
        + o.tip_usd * o.exchange_rate_ssp_per_usd, 2
    )::float8 AS rider_earnings_ssp,
    COALESCE((
      SELECT json_agg(json_build_object(
               'menu_item_id', i.menu_item_id,
               'name', p.name,
               'quantity', i.quantity,
               'unit_price_usd', i.unit_price_usd::float8,
               'line_total_usd', i.line_total_usd::float8,
               'line_total_ssp', i.line_total_ssp::float8
             ) ORDER BY p.name)
        FROM order_items i
        JOIN menu_items p ON p.id = i.menu_item_id
       WHERE i.order_id = o.id
    ), '[]'::json) AS items
  FROM orders o
  JOIN users cu ON cu.id = o.customer_id
  LEFT JOIN users ru ON ru.id = o.rider_id
  LEFT JOIN restaurant_profiles sp ON sp.user_id = o.restaurant_id
  LEFT JOIN users rsu ON rsu.id = o.restaurant_id
`;
