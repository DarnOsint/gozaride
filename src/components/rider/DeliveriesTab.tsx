"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapView, type MapMarker } from "@/components/MapView";
import { Icon } from "@/components/ui/Icon";
import { api, money, ssp } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, Spinner, errorText } from "@/components/app/ui";
import { ContactLinks, itemSummary, orderRef, timeAgo, type Order } from "@/components/app/orders";
import { distanceKm } from "@/lib/orderTransitions";

type Point = { lat: number; lng: number };

export function DeliveriesTab({ token, toast }: { token: string; toast: ToastFn }) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [active, setActive] = useState<Order | null>(null);
  const [ready, setReady] = useState<Order[] | null>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const positionRef = useRef<Point | null>(null);

  const loadActive = useCallback(async () => {
    try {
      const d = await api<{ orders: Order[] }>("/api/orders?status=out_for_delivery&limit=1", { token });
      setActive(d.orders[0] ?? null);
    } catch {
      setActive(null);
    }
  }, [token]);

  const loadReady = useCallback(async () => {
    try {
      const d = await api<{ orders: Order[] }>("/api/orders/available", { token });
      setReady(d.orders);
    } catch {
      setReady([]);
    }
  }, [token]);

  useEffect(() => {
    api<{ availability: { is_online: boolean } }>("/api/rider/availability", { token })
      .then((d) => setOnline(d.availability.is_online))
      .catch(() => setOnline(false));
    loadActive();
  }, [token, loadActive]);

  // While online: refresh orders every 15 seconds.
  useEffect(() => {
    if (!online) return;
    loadReady();
    const id = setInterval(() => {
      loadReady();
      loadActive();
    }, 15_000);
    return () => clearInterval(id);
  }, [online, loadReady, loadActive]);

  // While online: follow the device position and report it every 15 seconds.
  useEffect(() => {
    if (!online || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        positionRef.current = point;
        setPosition(point);
      },
      () => toast("Location permission denied. Customers will not see your position.", "error"),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [online, toast]);

  useEffect(() => {
    if (!online) return;
    const send = () => {
      const point = positionRef.current;
      if (point) api("/api/rider/location", { token, body: point }).catch(() => undefined);
    };
    send();
    const id = setInterval(send, 15_000);
    return () => clearInterval(id);
  }, [online, token]);

  async function toggleOnline(next: boolean) {
    setBusy("online");
    try {
      await api("/api/rider/availability", { token, body: { is_online: next } });
      setOnline(next);
      if (next) loadReady();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  async function claim(order: Order) {
    setBusy(`claim-${order.id}`);
    try {
      await api(`/api/orders/${order.id}/claim`, { token, method: "POST" });
      toast("Order taken. Head to the restaurant.");
      await Promise.all([loadActive(), loadReady()]);
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  async function markDelivered(order: Order) {
    setBusy("deliver");
    try {
      await api(`/api/orders/${order.id}/status`, { token, body: { status: "delivered" } });
      setActive(null);
      setConfirmingId(null);
      toast("Delivery complete. Cash recorded to your wallet.");
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  if (online === null) return <Spinner label="Checking your status" />;

  const toggle = (
    <button
      type="button"
      role="switch"
      aria-checked={online}
      aria-label={online ? "Go offline" : "Go online"}
      disabled={busy === "online" || (online && active !== null)}
      onClick={() => toggleOnline(!online)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50 ${
        online ? "bg-green-500" : "bg-white/20"
      }`}
    >
      <span
        className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
          online ? "left-7" : "left-1"
        }`}
      />
    </button>
  );

  return (
    <div className="space-y-5">
      <Card className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-bold text-white">
            <span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-green-500" : "bg-white/30"}`} aria-hidden />
            {online ? "You are online" : "You are offline"}
          </p>
          <p className="mt-0.5 text-sm text-white/50">
            {online
              ? active
                ? "Finish your current delivery to go offline."
                : "Ready orders nearby appear below."
              : "Go online to start receiving orders."}
          </p>
        </div>
        {toggle}
      </Card>

      {active && (
        <Card className="space-y-4 bg-orange-500/[0.07] ring-orange-500/30">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-400">Active delivery {orderRef(active.id)}</p>
            {active.picked_up_at && <span className="text-xs text-white/45">Picked up {timeAgo(active.picked_up_at)}</span>}
          </div>

          <ol className="space-y-3">
            <li className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-300">
                <Icon name="store" className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-xs text-white/45">Collect from</p>
                  <p className="font-semibold text-white">{active.restaurant_name}</p>
                  {active.pickup_address && <p className="text-sm text-white/60">{active.pickup_address}</p>}
                  <p className="mt-1 line-clamp-2 text-sm text-white/60">{itemSummary(active)}</p>
                </div>
                <ContactLinks phone={active.restaurant_phone} phoneLabel="Call restaurant" lat={active.pickup_lat} lng={active.pickup_lng} />
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-500/15 text-green-300">
                <Icon name="pin" className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-xs text-white/45">Deliver to</p>
                  <p className="font-semibold text-white">{active.customer_name}</p>
                  <p className="text-sm text-white/60">{active.delivery_address}</p>
                  {active.notes && (
                    <p className="mt-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-200">Note: {active.notes}</p>
                  )}
                </div>
                <ContactLinks phone={active.customer_phone} phoneLabel="Call customer" lat={active.delivery_lat} lng={active.delivery_lng} />
              </div>
            </li>
          </ol>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-neutral-950/60 p-3 ring-1 ring-orange-500/20">
              <p className="text-[11px] font-semibold uppercase text-white/50">Collect in cash</p>
              <p className="mt-0.5 font-bold text-white">{money(active.total_usd)}</p>
              <p className="text-xs text-white/50">{ssp(active.total_ssp)}</p>
            </div>
            <div className="rounded-xl bg-neutral-950/60 p-3 ring-1 ring-orange-500/20">
              <p className="text-[11px] font-semibold uppercase text-white/50">Your earnings</p>
              <p className="mt-0.5 font-bold text-green-400">{money(active.rider_earnings_usd)}</p>
              <p className="text-xs text-white/50">{ssp(active.rider_earnings_ssp)}</p>
            </div>
          </div>

          {active.pickup_lat !== null && active.pickup_lng !== null && active.delivery_lat !== null && active.delivery_lng !== null && (
            <div className="overflow-hidden rounded-2xl ring-1 ring-orange-500/30">
              <MapView
                center={position ?? { lat: active.delivery_lat, lng: active.delivery_lng }}
                zoom={14}
                follow={!!position}
                className="h-52 w-full"
                markers={[
                  { lat: active.pickup_lat, lng: active.pickup_lng, kind: "restaurant", label: active.restaurant_name },
                  { lat: active.delivery_lat, lng: active.delivery_lng, kind: "destination", label: "Customer" },
                  ...(position ? [{ ...position, kind: "rider" as const, label: "You" }] : []),
                ] satisfies MapMarker[]}
              />
            </div>
          )}

          {confirmingId === active.id ? (
            <div className="space-y-2 rounded-xl bg-neutral-950/60 p-3 ring-1 ring-orange-500/20">
              <p className="text-sm font-semibold text-white">Confirm you collected {money(active.total_usd)} in cash?</p>
              <p className="text-xs text-white/50">Your earnings are credited to your wallet once confirmed.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmingId(null)} className={`${BTN.secondary} flex-1`}>
                  Not yet
                </button>
                <button
                  type="button"
                  onClick={() => markDelivered(active)}
                  disabled={busy === "deliver"}
                  className={`${BTN.success} flex-1`}
                >
                  {busy === "deliver" ? "Saving…" : "Yes, delivered"}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmingId(active.id)} className={`${BTN.success} w-full`}>
              <Icon name="check" className="h-4 w-4" />
              Mark delivered & cash collected
            </button>
          )}
        </Card>
      )}

      {online && !active && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display tracking-tight text-base font-bold text-white">Ready for pickup</h2>
            <span className="text-xs text-white/50">Refreshes every 15s</span>
          </div>
          {ready === null ? (
            <Spinner label="Looking for orders" />
          ) : ready.length === 0 ? (
            <Empty icon="bike" title="No orders ready nearby" text="New ready orders will appear here automatically." />
          ) : (
            sortByDistance(ready, position).map(({ order: o, toPickupKm, tripKm }) => (
              <Card key={o.id} className="space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold text-white">{o.restaurant_name}</p>
                    {o.ready_at && <span className="shrink-0 text-xs text-white/45">Ready {timeAgo(o.ready_at)}</span>}
                  </div>
                  {o.pickup_address && <p className="mt-0.5 text-sm text-white/50">From {o.pickup_address}</p>}
                  <p className="mt-0.5 text-sm text-white/70">To {o.delivery_address}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-white/45">{itemSummary(o)}</p>
                  {(toPickupKm !== null || tripKm !== null) && (
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {toPickupKm !== null && (
                        <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-white/70">{toPickupKm.toFixed(1)} km to pickup</span>
                      )}
                      {tripKm !== null && <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-white/70">{tripKm.toFixed(1)} km trip</span>}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-green-400">
                    You earn {money(o.rider_earnings_usd)}
                    <span className="block text-xs font-normal text-white/50">{ssp(o.rider_earnings_ssp)}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => claim(o)}
                    disabled={busy === `claim-${o.id}`}
                    className={BTN.primary}
                  >
                    {busy === `claim-${o.id}` ? "Taking…" : "Take order"}
                  </button>
                </div>
              </Card>
            ))
          )}
        </section>
      )}

    </div>
  );
}

/** Ready orders with distances, nearest pickup first once the rider's position is known. */
function sortByDistance(orders: Order[], position: Point | null) {
  return orders
    .map((order) => {
      const hasPickup = order.pickup_lat !== null && order.pickup_lng !== null;
      const hasDrop = order.delivery_lat !== null && order.delivery_lng !== null;
      const pickup = hasPickup ? { lat: order.pickup_lat!, lng: order.pickup_lng! } : null;
      return {
        order,
        toPickupKm: position && pickup ? distanceKm(position, pickup) : null,
        tripKm: pickup && hasDrop ? distanceKm(pickup, { lat: order.delivery_lat!, lng: order.delivery_lng! }) : null,
      };
    })
    .sort((a, b) => (a.toPickupKm ?? Infinity) - (b.toPickupKm ?? Infinity));
}
