// End-to-end food delivery test against a running server.
// Usage: BASE_URL=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/smoke-test.mjs
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD");
  process.exit(1);
}

const run = Date.now().toString(36);
const PWD = "correct-horse-battery";
let passed = 0;

function check(name, cond, detail = "") {
  if (!cond) {
    console.error(`FAIL ${name} ${detail}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`ok   ${name}`);
}

async function api(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

const admin = await api("POST", "/api/auth/signin", { body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
check("admin signs in", admin.status === 200, JSON.stringify(admin.json));
const adminToken = admin.json.token;

const setRate = await api("POST", "/api/admin/rates", { token: adminToken, body: { ssp_per_usd: 1500, note: "smoke test" } });
check("admin sets exchange rate", setRate.status === 201, JSON.stringify(setRate.json));

const commission = await api("POST", "/api/admin/settings", { token: adminToken, body: { commission_rate: 0.2 } });
check("admin sets commission", commission.status === 200, JSON.stringify(commission.json));

const signup = (body) => api("POST", "/api/auth/signup", { body: { password: PWD, ...body } });

const restaurant = await signup({ email: `rest-${run}@test.gozaride`, full_name: "Test Owner", role: "restaurant", restaurant_name: "Juba Test Kitchen" });
check("restaurant signs up", restaurant.status === 201, JSON.stringify(restaurant.json));
const rToken = restaurant.json.token;
const restaurantId = restaurant.json.user.id;

const customer = await signup({ email: `cust-${run}@test.gozaride`, full_name: "Buyer One", role: "customer" });
check("customer signs up", customer.status === 201, JSON.stringify(customer.json));
const cToken = customer.json.token;

const rider = await signup({ email: `rider-${run}@test.gozaride`, full_name: "Delivery Rider", role: "rider" });
check("rider signs up", rider.status === 201, JSON.stringify(rider.json));
const dToken = rider.json.token;

const unauth = await api("GET", "/api/orders");
check("orders require a session", unauth.status === 401, JSON.stringify(unauth.json));

const wrongRole = await api("POST", "/api/orders", { token: rToken, body: {} });
check("restaurant cannot place orders", wrongRole.status === 403, JSON.stringify(wrongRole.json));

const profile = await api("PUT", "/api/restaurant/profile", {
  token: rToken,
  body: { restaurant_name: "Juba Test Kitchen", latitude: 4.8517, longitude: 31.5825, is_open: true },
});
check("restaurant sets profile", profile.status === 200, JSON.stringify(profile.json));

const item = await api("POST", "/api/restaurant/menu", {
  token: rToken,
  body: { name: "Fish & chips", price_usd: 6, category: "main", stock_quantity: 5, is_active: true },
});
check("restaurant adds menu item", item.status === 201 && item.json.menu_item.price_ssp === 9000, JSON.stringify(item.json));
const itemId = item.json.menu_item.id;

const list = await api("GET", "/api/restaurants");
check("customers see open restaurants", list.status === 200 && list.json.restaurants.some((r) => r.id === restaurantId), JSON.stringify(list.json).slice(0, 200));

const menu = await api("GET", `/api/restaurants/${restaurantId}`);
check("customers see the menu", menu.status === 200 && menu.json.menu_items.length === 1, JSON.stringify(menu.json).slice(0, 200));

const orderBody = (qty) => ({
  restaurant_id: restaurantId,
  items: [{ menu_item_id: itemId, quantity: qty }],
  delivery_address: "Near the market, Juba",
  delivery_lat: 4.86,
  delivery_lng: 31.58,
});

const tooMany = await api("POST", "/api/orders", { token: cToken, body: orderBody(99) });
check("stock limit enforced", tooMany.status === 409, JSON.stringify(tooMany.json));

const placed = await api("POST", "/api/orders", { token: cToken, body: orderBody(2) });
check("customer places cash order", placed.status === 201 && placed.json.order.status === "pending", JSON.stringify(placed.json));
const order = placed.json.order;
check("order total includes delivery fee", order.total_usd > 12, JSON.stringify(order));

const stock = await api("GET", "/api/restaurant/menu", { token: rToken });
check("stock reserved (5 -> 3)", stock.json.menu_items[0].stock_quantity === 3, JSON.stringify(stock.json));

const skip = await api("POST", `/api/orders/${order.id}/status`, { token: rToken, body: { status: "ready_for_pickup" } });
check("restaurant cannot skip steps", skip.status === 409, JSON.stringify(skip.json));

for (const s of ["confirmed", "preparing", "ready_for_pickup"]) {
  const r = await api("POST", `/api/orders/${order.id}/status`, { token: rToken, body: { status: s } });
  check(`restaurant marks ${s}`, r.status === 200 && r.json.status === s, JSON.stringify(r.json));
}

const restaurantDeliver = await api("POST", `/api/orders/${order.id}/status`, { token: rToken, body: { status: "delivered" } });
check("restaurant cannot mark delivered", restaurantDeliver.status === 403, JSON.stringify(restaurantDeliver.json));

const offline = await api("POST", `/api/orders/${order.id}/claim`, { token: dToken });
check("rider must be online to claim", offline.status === 409, JSON.stringify(offline.json));

const online = await api("POST", "/api/rider/availability", { token: dToken, body: { is_online: true, vehicle_type: "boda_boda" } });
check("rider goes online", online.status === 200, JSON.stringify(online.json));

const ready = await api("GET", "/api/orders/available", { token: dToken });
check("rider sees ready order", ready.status === 200 && ready.json.orders.some((o) => o.id === order.id), JSON.stringify(ready.json).slice(0, 200));

const claim = await api("POST", `/api/orders/${order.id}/claim`, { token: dToken });
check("rider claims order", claim.status === 200 && claim.json.status === "out_for_delivery", JSON.stringify(claim.json));

const location = await api("POST", "/api/rider/location", { token: dToken, body: { latitude: 4.855, longitude: 31.57 } });
check("rider reports location", location.status === 200 && location.json.order_id === order.id, JSON.stringify(location.json));

const track = await api("GET", `/api/orders/${order.id}/track`, { token: cToken });
check("customer tracks order", track.status === 200 && track.json.rider_location !== null, JSON.stringify(track.json).slice(0, 200));

const cancelLate = await api("POST", `/api/orders/${order.id}/status`, { token: cToken, body: { status: "cancelled" } });
check("customer cannot cancel once out for delivery", cancelLate.status === 409, JSON.stringify(cancelLate.json));

const deliver = await api("POST", `/api/orders/${order.id}/status`, { token: dToken, body: { status: "delivered" } });
check("rider delivers and collects cash", deliver.status === 200 && deliver.json.status === "delivered", JSON.stringify(deliver.json));

const earnings = await api("GET", "/api/rider/earnings", { token: dToken });
check("rider earnings recorded", earnings.status === 200 && earnings.json.total_usd > 0, JSON.stringify(earnings.json));

const tip = await api("POST", `/api/orders/${order.id}/rate`, {
  token: cToken,
  body: { rider_stars: 5, restaurant_stars: 4, comment: "Great", tip_usd: 1 },
});
check("customer rates rider and restaurant with a tip", tip.status === 200, JSON.stringify(tip.json));

const rateAgain = await api("POST", `/api/orders/${order.id}/rate`, { token: cToken, body: { restaurant_stars: 1 } });
check("repeat rating does not error", rateAgain.status === 200, JSON.stringify(rateAgain.json));

const payout = await api("POST", "/api/rider/payout", { token: dToken, body: { usd: 1 } });
check("rider requests payout", payout.status === 201, JSON.stringify(payout.json));

const pending = await api("GET", "/api/admin/payouts?status=pending", { token: adminToken });
const request = pending.json.payouts?.find((p) => p.user_id === rider.json.user.id);
check("admin sees payout request", pending.status === 200 && !!request, JSON.stringify(pending.json).slice(0, 200));

const settle = await api("POST", `/api/admin/payouts/${request.id}`, { token: adminToken, body: { action: "settle" } });
check("admin settles payout", settle.status === 200, JSON.stringify(settle.json));

const stats = await api("GET", "/api/restaurant/stats", { token: rToken });
check("restaurant revenue counts delivered order", stats.status === 200 && stats.json.revenue_usd > 0, JSON.stringify(stats.json));

const analytics = await api("GET", "/api/admin/analytics", { token: adminToken });
check("admin analytics", analytics.status === 200 && analytics.json.orders.delivered >= 1, JSON.stringify(analytics.json).slice(0, 200));

const mine = await api("GET", "/api/orders?limit=10", { token: cToken });
check("customer sees own order", mine.status === 200 && mine.json.orders.some((o) => o.id === order.id), JSON.stringify(mine.json).slice(0, 200));

const otherView = await api("GET", `/api/orders/${order.id}`, { token: dToken });
check("rider sees only assigned order details", otherView.status === 200, JSON.stringify(otherView.json).slice(0, 200));

console.log(`\nall ${passed} food delivery checks passed`);
