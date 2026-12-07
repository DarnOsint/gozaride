"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError, money, ssp } from "@/lib/client";
import { MapView, type MapMarker } from "@/components/MapView";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";

// Juba, South Sudan — default map centre.
const JUBA = { lat: 4.8594, lng: 31.5713 };

type Restaurant = {
  id: string;
  restaurant_name: string;
  address: string | null;
  is_open: boolean;
  rating_avg: number;
  rating_count: number;
  menu_count: number;
};

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price_usd: number;
  price_ssp: number;
  category: string;
  stock_quantity: number;
};

type RestaurantDetail = {
  restaurant: Restaurant & { latitude: number | null; longitude: number | null };
  menu_items: MenuItem[];
};

type OrderItem = { name: string; quantity: number; line_total_usd: number };

type Order = {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  status: string;
  total_usd: number;
  total_ssp: number;
  delivery_fee_ssp: number;
  tip_usd: number;
  delivery_address: string;
  rider_name: string | null;
  items: OrderItem[];
  created_at: string;
};

type Track = {
  status: string;
  rider_id: string | null;
  rider_name: string | null;
  origin: { lat: number; lng: number; name: string | null };
  destination: { lat: number; lng: number; name: string | null };
  rider_location: { latitude: number; longitude: number; recorded_at: string } | null;
};

const ACTIVE = ["pending", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery"];
const CANCELLABLE = ["pending", "confirmed"];

const field =
  "mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30";

function LiveOrder({ orderId, token }: { orderId: string; token: string }) {
  const [track, setTrack] = useState<Track | null>(null);

  useEffect(() => {
    let alive = true;
    async function poll() {
      try {
        const data = await api<Track>(`/api/orders/${orderId}/track`, { token });
        if (alive) setTrack(data);
      } catch {
        // keep the last known position on transient errors
      }
    }
    poll();
    const id = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [orderId, token]);

  if (!track) return <p className="mt-2 text-sm text-gray-500">Loading live map…</p>;

  const markers: MapMarker[] = [
    { lat: track.origin.lat, lng: track.origin.lng, kind: "restaurant", label: track.origin.name || "Restaurant" },
    { lat: track.destination.lat, lng: track.destination.lng, kind: "destination", label: "You" },
  ];
  if (track.rider_location) {
    markers.push({
      lat: track.rider_location.latitude,
      lng: track.rider_location.longitude,
      kind: "rider",
      label: track.rider_name ?? "Rider",
    });
  }
  const center = track.rider_location
    ? { lat: track.rider_location.latitude, lng: track.rider_location.longitude }
    : { lat: track.destination.lat, lng: track.destination.lng };

  return (
    <div className="mt-3">
      <MapView
        center={center}
        zoom={14}
        markers={markers}
        follow={!!track.rider_location}
        className="h-56 w-full rounded-xl ring-1 ring-gray-200"
      />
      <p className="mt-1 text-xs text-gray-500">
        {track.rider_location
          ? `Rider last seen ${new Date(track.rider_location.recorded_at).toLocaleTimeString()}`
          : "Waiting for a rider to share their location…"}
      </p>
    </div>
  );
}

function RateOrder({ orderId, hasRider, token, onDone }: { orderId: string; hasRider: boolean; token: string; onDone: () => void }) {
  const [riderStars, setRiderStars] = useState(5);
  const [restaurantStars, setRestaurantStars] = useState(5);
  const [tip, setTip] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/api/orders/${orderId}/rate`, {
        token,
        body: {
          rider_stars: hasRider ? riderStars : undefined,
          restaurant_stars: restaurantStars,
          tip_usd: tip ? Number(tip) : 0,
        },
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit rating");
    } finally {
      setBusy(false);
    }
  }

  const stars = (value: number, set: (n: number) => void, label: string) => (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">{label} rating</legend>
      <span aria-hidden className="mr-1 text-sm text-gray-600">{label}</span>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="cursor-pointer">
          <input
            type="radio"
            name={label}
            value={n}
            checked={value === n}
            onChange={() => set(n)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={`text-xl leading-none transition peer-focus-visible:ring-2 peer-focus-visible:ring-orange-500 ${
              n <= value ? "text-orange-500" : "text-gray-300 hover:text-orange-300"
            }`}
          >
            ★
          </span>
        </label>
      ))}
      <span className="ml-1 text-xs text-gray-500">{value}/5</span>
    </fieldset>
  );

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-3">
      {hasRider && stars(riderStars, setRiderStars, "Rider")}
      {stars(restaurantStars, setRestaurantStars, "Food")}
      <label className="text-sm text-gray-600">
        Tip for rider (USD)
        <input
          type="number"
          min="0"
          step="0.01"
          value={tip}
          onChange={(e) => setTip(e.target.value)}
          placeholder="0.00"
          className="ml-2 w-24 rounded-lg border border-gray-300 px-2 py-1 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {busy ? "Sending..." : "Submit"}
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}

function CustomerDashboard({ token }: { token: string }) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selected, setSelected] = useState<RestaurantDetail | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [address, setAddress] = useState("");
  const [drop, setDrop] = useState<{ lat: number; lng: number } | null>(null);
  const [picking, setPicking] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [rated, setRated] = useState<Set<string>>(new Set());
  const [rate, setRate] = useState<number | null>(null);

  const loadRestaurants = useCallback(async () => {
    const data = await api<{ restaurants: Restaurant[] }>("/api/restaurants", { token });
    setRestaurants(data.restaurants);
  }, [token]);

  const loadOrders = useCallback(async () => {
    const data = await api<{ orders: Order[] }>("/api/orders?limit=30", { token });
    setOrders(data.orders);
  }, [token]);

  useEffect(() => {
    loadRestaurants().catch((e) => setMessage(e instanceof Error ? e.message : "Could not load restaurants"));
    loadOrders().catch(() => {});
    api<{ ssp_per_usd: number }>("/api/rates", {})
      .then((r) => setRate(r.ssp_per_usd))
      .catch(() => setRate(null));
  }, [loadRestaurants, loadOrders]);

  useEffect(() => {
    if (!orders.some((o) => ACTIVE.includes(o.status))) return;
    const id = setInterval(() => loadOrders().catch(() => {}), 10000);
    return () => clearInterval(id);
  }, [orders, loadOrders]);

  async function openRestaurant(id: string) {
    setMessage(null);
    try {
      const data = await api<RestaurantDetail>(`/api/restaurants/${id}`, { token });
      setSelected(data);
      setCart({});
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Could not load the menu");
    }
  }

  function setQty(item: MenuItem, qty: number) {
    setCart((c) => {
      const next = { ...c };
      const clamped = Math.min(Math.max(qty, 0), item.stock_quantity, 100);
      if (clamped === 0) delete next[item.id];
      else next[item.id] = clamped;
      return next;
    });
  }

  const cartLines = useMemo(() => {
    if (!selected) return [];
    return selected.menu_items
      .filter((m) => cart[m.id])
      .map((m) => ({ item: m, qty: cart[m.id], total_usd: Math.round(m.price_usd * cart[m.id] * 100) / 100 }));
  }, [cart, selected]);

  const subtotalUsd = cartLines.reduce((s, l) => s + l.total_usd, 0);
  const cartCount = cartLines.reduce((s, l) => s + l.qty, 0);
  const hasActive = orders.some((o) => ACTIVE.includes(o.status));

  function locate() {
    if (!navigator.geolocation) {
      setMessage("Your browser cannot share location. Pick the drop-off on the map instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setDrop({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setMessage("Location permission was denied. Pick the drop-off on the map instead."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function placeOrder(e: FormEvent) {
    e.preventDefault();
    if (!selected || cartLines.length === 0) return;
    if (!drop) {
      setMessage("Set your delivery location on the map first.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/orders", {
        token,
        body: {
          restaurant_id: selected.restaurant.id,
          items: cartLines.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty })),
          delivery_address: address.trim(),
          delivery_lat: drop.lat,
          delivery_lng: drop.lng,
          notes: notes.trim() || undefined,
        },
      });
      setMessage("Order placed. Pay the rider in cash when your food arrives.");
      setCart({});
      setSelected(null);
      setAddress("");
      setNotes("");
      setDrop(null);
      await loadOrders();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Could not place the order");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setMessage(null);
    try {
      await api(`/api/orders/${id}/status`, { token, body: { status: "cancelled", reason: "Cancelled by customer" } });
      await loadOrders();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Could not cancel");
    }
  }

  const markers: MapMarker[] = drop ? [{ ...drop, kind: "destination", label: "Delivery" }] : [];
  const mapCenter = drop ?? JUBA;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-3">
      <section className="lg:col-span-2">
        {selected ? (
          <>
            <button onClick={() => setSelected(null)} className="text-sm text-orange-600 hover:underline">
              ← All restaurants
            </button>
            <h1 className="mt-2 text-2xl font-bold">{selected.restaurant.restaurant_name}</h1>
            <p className="text-sm text-gray-600">
              {selected.restaurant.address ?? ""}
              {selected.restaurant.rating_count > 0 && ` · ${selected.restaurant.rating_avg.toFixed(1)} ★ (${selected.restaurant.rating_count})`}
            </p>
            {!selected.restaurant.is_open && (
              <p className="mt-3 rounded-lg bg-yellow-50 px-4 py-2 text-sm text-yellow-800">This restaurant is closed right now.</p>
            )}

            <ul className="mt-6 space-y-3">
              {selected.menu_items.length === 0 && <li className="text-gray-500">No menu items available.</li>}
              {selected.menu_items.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 ring-1 ring-gray-200">
                  <div>
                    <p className="font-medium">{m.name}</p>
                    {m.description && <p className="text-sm text-gray-600">{m.description}</p>}
                    <p className="mt-1 text-sm">
                      <span className="font-semibold">{money(m.price_usd)}</span>
                      <span className="text-gray-500"> · {ssp(m.price_ssp)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQty(m, (cart[m.id] ?? 0) - 1)}
                      disabled={!cart[m.id]}
                      className="h-8 w-8 rounded-full border border-gray-300 disabled:opacity-40"
                      aria-label={`Remove one ${m.name}`}
                    >
                      −
                    </button>
                    <span className="w-6 text-center">{cart[m.id] ?? 0}</span>
                    <button
                      type="button"
                      onClick={() => setQty(m, (cart[m.id] ?? 0) + 1)}
                      disabled={!selected.restaurant.is_open || (cart[m.id] ?? 0) >= m.stock_quantity}
                      className="h-8 w-8 rounded-full bg-orange-600 text-white disabled:opacity-40"
                      aria-label={`Add one ${m.name}`}
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {cartLines.length > 0 && (
              <form onSubmit={placeOrder} className="mt-8 space-y-4 rounded-2xl bg-white p-6 ring-1 ring-gray-200">
                <h2 className="text-lg font-bold">Checkout</h2>
                <p className="text-sm text-gray-600">
                  {cartCount} item(s) · subtotal {money(subtotalUsd)}. Delivery fee is added at checkout. Pay the rider in cash.
                </p>
                <label className="block">
                  <span className="text-sm font-medium">Delivery address</span>
                  <input className={field} required minLength={5} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, area, landmark" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Notes (optional)</span>
                  <input className={field} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </label>
                <div className="flex flex-wrap gap-3 text-sm">
                  <button type="button" onClick={locate} className="text-orange-600 hover:underline">
                    {drop ? "Location set — use my current location again" : "Use my current location"}
                  </button>
                  <button type="button" onClick={() => setPicking(!picking)} className={picking ? "font-medium text-orange-700" : "text-orange-600 hover:underline"}>
                    {picking ? "Tap the map…" : "Pick on map"}
                  </button>
                </div>
                <MapView
                  center={mapCenter}
                  zoom={13}
                  markers={markers}
                  onPick={picking ? (p) => { setDrop(p); setPicking(false); } : undefined}
                  className="h-56 w-full rounded-xl ring-1 ring-gray-200"
                />
                <button
                  type="submit"
                  disabled={busy || !selected.restaurant.is_open || !rate}
                  className="w-full rounded-xl bg-orange-600 py-3 font-medium text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {!rate ? "Ordering unavailable right now" : busy ? "Placing order..." : "Place cash-on-delivery order"}
                </button>
              </form>
            )}
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Restaurants near you</h1>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {restaurants.length === 0 && <li className="text-gray-500">No restaurants yet.</li>}
              {restaurants.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => openRestaurant(r.id)}
                    className="w-full rounded-2xl bg-white p-5 text-left ring-1 ring-gray-200 transition hover:ring-orange-300"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{r.restaurant_name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${r.is_open ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                        {r.is_open ? "Open" : "Closed"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-gray-600">{r.address ?? "Address not set"}</p>
                    <p className="mt-2 text-xs text-gray-500">
                      {r.menu_count} items{r.rating_count > 0 ? ` · ${r.rating_avg.toFixed(1)} ★` : ""}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {message && <p role="status" className="mt-6 rounded-lg bg-orange-50 px-3 py-2 text-sm text-gray-800">{message}</p>}
      </section>

      <section>
        <h2 className="text-2xl font-bold">My orders</h2>
        {rate === null && <p className="mt-2 text-xs text-yellow-700">Ordering is paused until the exchange rate is set.</p>}
        <ul className="mt-6 space-y-3">
          {orders.length === 0 && <li className="text-gray-500">No orders yet.</li>}
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl bg-white p-4 ring-1 ring-gray-200">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{o.restaurant_name}</span>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{ORDER_STATUS_LABEL[o.status] ?? o.status}</span>
              </div>
              <p className="mt-1 text-sm text-gray-600">
                {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
              </p>
              <p className="mt-1 text-sm">
                <span className="font-semibold">{money(o.total_usd)}</span>
                <span className="text-gray-500"> · {ssp(o.total_ssp)} · cash on delivery</span>
              </p>
              {CANCELLABLE.includes(o.status) && (
                <button onClick={() => cancel(o.id)} className="mt-3 text-sm text-red-600 hover:underline">
                  Cancel order
                </button>
              )}
              {(o.status === "out_for_delivery" || o.status === "ready_for_pickup") && <LiveOrder orderId={o.id} token={token} />}
              {o.status === "delivered" && !rated.has(o.id) && (
                <RateOrder
                  orderId={o.id}
                  hasRider={!!o.rider_name}
                  token={token}
                  onDone={() => {
                    setRated((s) => new Set(s).add(o.id));
                    setMessage("Thanks for your feedback!");
                  }}
                />
              )}
            </li>
          ))}
        </ul>
        {hasActive && <p className="mt-4 text-xs text-gray-500">Updates refresh automatically.</p>}
      </section>
    </div>
  );
}

export default function CustomerPage() {
  const { token } = useAuth();
  return (
    <RequireRole roles={["customer"]}>
      {() => <CustomerDashboard token={token!} />}
    </RequireRole>
  );
}
