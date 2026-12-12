"use client";

import { useCallback, useEffect, useState } from "react";
import { MapView, type MapMarker } from "@/components/MapView";
import { Icon } from "@/components/ui/Icon";
import { api, money, ssp } from "@/lib/client";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, ErrorNote, Spinner, StatusPill, errorText } from "@/components/app/ui";

type OrderItem = { name: string; quantity: number };

type Order = {
  id: string;
  status: string;
  restaurant_name: string;
  total_usd: number;
  total_ssp: number;
  rider_name: string | null;
  items: OrderItem[];
  created_at: string;
};

type Track = {
  status: string;
  rider_name: string | null;
  origin: { lat: number; lng: number; name: string | null };
  destination: { lat: number; lng: number; name: string | null };
  rider_location: { latitude: number; longitude: number; recorded_at: string } | null;
};

const ACTIVE = ["pending", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery"];
const CANCELLABLE = ["pending", "confirmed"];
const PROGRESS = ["confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "delivered"];

export function MyOrdersTab({ token, toast }: { token: string; toast: ToastFn }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [tracking, setTracking] = useState<string | null>(null);
  const [rating, setRating] = useState<string | null>(null);
  const [rated, setRated] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>("/api/orders?limit=30", { token });
      setOrders(data.orders);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const hasActive = orders?.some((o) => ACTIVE.includes(o.status)) ?? false;
  useEffect(() => {
    if (!hasActive) return;
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, [hasActive, load]);

  async function cancel(order: Order) {
    try {
      await api(`/api/orders/${order.id}/status`, {
        token,
        body: { status: "cancelled", reason: "Cancelled by customer" },
      });
      setConfirming(null);
      toast("Order cancelled");
      await load();
    } catch (e) {
      toast(errorText(e), "error");
    }
  }

  if (error && !orders) return <ErrorNote message={error} />;
  if (!orders) return <Spinner label="Loading your orders" />;
  if (orders.length === 0) {
    return <Empty icon="receipt" title="No orders yet" text="Your orders and their progress will show up here." />;
  }

  return (
    <div className="space-y-3">
      {hasActive && <p className="text-xs text-white/50">Updates refresh automatically.</p>}
      {orders.map((order) => {
        const isActive = ACTIVE.includes(order.status);
        const canTrack = order.status === "ready_for_pickup" || order.status === "out_for_delivery";
        const canRate = order.status === "delivered" && !rated.has(order.id);
        const stepIndex = PROGRESS.indexOf(order.status);

        return (
          <Card key={order.id} className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{order.restaurant_name}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-white/50">
                  {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                </p>
              </div>
              <StatusPill status={order.status} />
            </div>

            {isActive && order.status !== "pending" && (
              <div className="flex gap-1" aria-label={`Progress: ${ORDER_STATUS_LABEL[order.status] ?? order.status}`}>
                {PROGRESS.map((step, i) => (
                  <span
                    key={step}
                    className={`h-1.5 flex-1 rounded-full ${i <= stepIndex ? "bg-orange-500" : "bg-white/10"}`}
                  />
                ))}
              </div>
            )}

            <div className="flex items-baseline justify-between gap-3">
              <span className="font-bold text-white">{money(order.total_usd)}</span>
              <span className="text-right text-xs text-white/50">
                {ssp(order.total_ssp)} · cash on delivery
                <br />
                {new Date(order.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </div>

            {(canTrack || canRate || CANCELLABLE.includes(order.status)) && (
              <div className="flex flex-wrap gap-2 border-t border-white/5 pt-3">
                {canTrack && (
                  <button
                    type="button"
                    onClick={() => setTracking(tracking === order.id ? null : order.id)}
                    className={BTN.secondary + " !px-3 !py-2 text-xs"}
                  >
                    <Icon name="map" className="h-4 w-4" />
                    {tracking === order.id ? "Hide map" : "Track rider"}
                  </button>
                )}
                {canRate && (
                  <button
                    type="button"
                    onClick={() => setRating(rating === order.id ? null : order.id)}
                    className={BTN.secondary + " !px-3 !py-2 text-xs"}
                  >
                    <Icon name="star" className="h-4 w-4" />
                    Rate & tip
                  </button>
                )}
                {CANCELLABLE.includes(order.status) &&
                  (confirming === order.id ? (
                    <div className="flex w-full items-center justify-between gap-2 rounded-xl bg-red-500/10 px-3 py-2">
                      <span className="text-xs font-medium text-red-300">Cancel this order?</span>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setConfirming(null)} className={BTN.small + " text-white/75 hover:bg-white/10"}>
                          Keep
                        </button>
                        <button type="button" onClick={() => cancel(order)} className={BTN.small + " bg-red-600 text-white hover:bg-red-700"}>
                          Cancel order
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirming(order.id)} className={BTN.small + " text-red-400 hover:bg-red-500/10"}>
                      Cancel order
                    </button>
                  ))}
              </div>
            )}

            {isActive && !canTrack && order.status !== "pending" && (
              <p className="text-xs text-white/50">The restaurant is preparing your order. Tracking starts when a rider picks it up.</p>
            )}

            {tracking === order.id && <LiveTrack orderId={order.id} token={token} />}
            {rating === order.id && (
              <RateOrder
                order={order}
                token={token}
                toast={toast}
                onDone={() => {
                  setRated((s) => new Set(s).add(order.id));
                  setRating(null);
                }}
              />
            )}
          </Card>
        );
      })}
    </div>
  );
}

function LiveTrack({ orderId, token }: { orderId: string; token: string }) {
  const [track, setTrack] = useState<Track | null>(null);

  useEffect(() => {
    let alive = true;
    const poll = () =>
      api<Track>(`/api/orders/${orderId}/track`, { token })
        .then((t) => alive && setTrack(t))
        .catch(() => undefined);
    poll();
    const id = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [orderId, token]);

  if (!track) return <p className="text-sm text-white/50">Loading live map…</p>;

  const markers: MapMarker[] = [
    { lat: track.origin.lat, lng: track.origin.lng, kind: "restaurant", label: track.origin.name ?? "Restaurant" },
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
    <div className="space-y-2">
      <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
        <MapView center={center} zoom={14} markers={markers} follow={!!track.rider_location} className="h-56 w-full" />
      </div>
      <p className="text-xs text-white/50">
        {track.rider_location
          ? `${track.rider_name ?? "Your rider"} last seen ${new Date(track.rider_location.recorded_at).toLocaleTimeString()}`
          : "Waiting for a rider to share their location…"}
      </p>
    </div>
  );
}

function RateOrder({ order, token, toast, onDone }: { order: Order; token: string; toast: ToastFn; onDone: () => void }) {
  const [riderStars, setRiderStars] = useState(5);
  const [foodStars, setFoodStars] = useState(5);
  const [tip, setTip] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api(`/api/orders/${order.id}/rate`, {
        token,
        body: {
          rider_stars: order.rider_name ? riderStars : undefined,
          restaurant_stars: foodStars,
          tip_usd: Number(tip) || 0,
        },
      });
      toast("Thanks for your feedback!");
      onDone();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl bg-white/[0.04] p-4">
      {order.rider_name && <StarRow label={`Rider · ${order.rider_name}`} value={riderStars} onChange={setRiderStars} />}
      <StarRow label={`Food · ${order.restaurant_name}`} value={foodStars} onChange={setFoodStars} />
      <div>
        <label htmlFor={`tip-${order.id}`} className="mb-1.5 block text-sm font-medium text-white/75">
          Tip for the rider (USD)
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-white/50">$</span>
          <input
            id={`tip-${order.id}`}
            inputMode="decimal"
            value={tip}
            onChange={(e) => setTip(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-xl border border-white/15 bg-neutral-900 py-2.5 pl-7 pr-3.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/15"
          />
        </div>
      </div>
      <button type="button" onClick={submit} disabled={busy} className={`${BTN.dark} w-full`}>
        {busy ? "Sending…" : "Submit rating"}
      </button>
    </div>
  );
}

function StarRow({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-white/75">{label}</p>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onClick={() => onChange(n)}
            className="rounded-md p-1 transition active:scale-90"
          >
            <Icon name="star" className={`h-7 w-7 ${n <= value ? "fill-current text-orange-500" : "text-white/25"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
