"use client";

import { useCallback, useEffect, useState } from "react";
import { MapView, type MapMarker } from "@/components/MapView";
import { Icon } from "@/components/ui/Icon";
import { api, money, ssp } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Empty, ErrorNote, Segments, Sheet, Spinner, StatusPill, errorText } from "@/components/app/ui";
import {
  ACTIVE_STATUSES,
  ContactLinks,
  OrderTimeline,
  itemSummary,
  orderRef,
  orderUsd,
  timeAgo,
  type Order,
} from "@/components/app/orders";

type Track = {
  status: string;
  rider_name: string | null;
  origin: { lat: number; lng: number; name: string | null };
  destination: { lat: number; lng: number; name: string | null };
  rider_location: { latitude: number; longitude: number; recorded_at: string } | null;
};

const CANCELLABLE = ["pending", "confirmed"];
const PROGRESS = ["confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "delivered"];

const STATUS_HINT: Record<string, string> = {
  pending: "Waiting for the restaurant to confirm",
  confirmed: "The restaurant accepted your order",
  preparing: "Your food is being prepared",
  ready_for_pickup: "Ready, waiting for a rider",
  out_for_delivery: "Your rider is on the way",
};

export function MyOrdersTab({
  token,
  toast,
  focusOrderId,
  onFocusHandled,
  onReorder,
}: {
  token: string;
  toast: ToastFn;
  /** Open this order's details once orders load (from an alert). */
  focusOrderId?: string | null;
  onFocusHandled?: () => void;
  onReorder: (order: Order) => void;
}) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"active" | "past">("active");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>("/api/orders?limit=50", { token });
      setOrders(data.orders);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const active = orders?.filter((o) => ACTIVE_STATUSES.includes(o.status)) ?? [];
  const past = orders?.filter((o) => !ACTIVE_STATUSES.includes(o.status)) ?? [];

  // Keep live orders fresh.
  useEffect(() => {
    if (active.length === 0) return;
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, [active.length, load]);

  // Default to Past when nothing is in progress.
  useEffect(() => {
    if (orders && active.length === 0 && past.length > 0) setView("past");
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders === null]);

  useEffect(() => {
    if (!focusOrderId || !orders) return;
    if (orders.some((o) => o.id === focusOrderId)) setOpenId(focusOrderId);
    onFocusHandled?.();
  }, [focusOrderId, orders, onFocusHandled]);

  if (error && !orders) return <ErrorNote message={error} />;
  if (!orders) return <Spinner label="Loading your orders" />;
  if (orders.length === 0) {
    return <Empty icon="receipt" title="No orders yet" text="Your orders and their progress will show up here." />;
  }

  const list = view === "active" ? active : past;
  const opened = orders.find((o) => o.id === openId) ?? null;

  return (
    <div className="space-y-4">
      <Segments
        label="Order list"
        value={view}
        onChange={setView}
        options={[
          { id: "active", label: "In progress", count: active.length },
          { id: "past", label: "Past orders", count: past.length },
        ]}
      />

      {list.length === 0 ? (
        <Empty
          icon="receipt"
          title={view === "active" ? "Nothing in progress" : "No past orders"}
          text={view === "active" ? "Orders you place will be tracked here." : "Delivered and cancelled orders appear here."}
        />
      ) : (
        <ul className="space-y-3">
          {list.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} onOpen={() => setOpenId(order.id)} />
            </li>
          ))}
        </ul>
      )}

      {active.length > 0 && view === "active" && <p className="text-center text-xs text-white/40">Updates refresh automatically.</p>}

      {opened && (
        <OrderSheet
          order={opened}
          token={token}
          toast={toast}
          onClose={() => setOpenId(null)}
          onChanged={load}
          onReorder={() => {
            setOpenId(null);
            onReorder(opened);
          }}
        />
      )}
    </div>
  );
}

function OrderCard({ order, onOpen }: { order: Order; onOpen: () => void }) {
  const isActive = ACTIVE_STATUSES.includes(order.status);
  const stepIndex = PROGRESS.indexOf(order.status);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full space-y-3 rounded-2xl p-4 text-left ring-1 transition active:scale-[0.99] ${
        isActive ? "bg-orange-500/[0.07] ring-orange-500/25" : "bg-white/[0.04] ring-white/10 hover:bg-white/[0.06]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-bold text-white">{order.restaurant_name}</p>
          <p className="mt-0.5 line-clamp-1 text-sm text-white/50">{itemSummary(order)}</p>
        </div>
        <StatusPill status={order.status} />
      </div>

      {isActive && (
        <div className="space-y-2">
          <div className="flex gap-1" aria-hidden>
            {PROGRESS.map((step, i) => (
              <span key={step} className={`h-1.5 flex-1 rounded-full ${i <= stepIndex ? "bg-orange-500" : "bg-white/10"}`} />
            ))}
          </div>
          <p className="text-sm font-medium text-white/80">{STATUS_HINT[order.status]}</p>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-bold text-white">
          {money(order.total_usd)} <span className="font-normal text-white/45">· {ssp(order.total_ssp)}</span>
        </span>
        <span className="flex items-center gap-1 text-xs text-white/45">
          {orderRef(order.id)} · {timeAgo(order.created_at)}
          <Icon name="chevron" className="h-4 w-4" />
        </span>
      </div>

      {order.status === "delivered" && !order.customer_rated && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-orange-400">
          <Icon name="star" className="h-4 w-4" />
          Rate your order
        </p>
      )}
    </button>
  );
}

function OrderSheet({
  order,
  token,
  toast,
  onClose,
  onChanged,
  onReorder,
}: {
  order: Order;
  token: string;
  toast: ToastFn;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onReorder: () => void;
}) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const canTrack = order.status === "out_for_delivery";
  const subtotalUsd = orderUsd(order, order.subtotal_ssp);
  const feeUsd = orderUsd(order, order.delivery_fee_ssp);

  async function cancel() {
    setBusy(true);
    try {
      await api(`/api/orders/${order.id}/status`, { token, body: { status: "cancelled", reason: "Cancelled by customer" } });
      toast("Order cancelled");
      setConfirmingCancel(false);
      await onChanged();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={`${order.restaurant_name} ${orderRef(order.id)}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <StatusPill status={order.status} />
          <span className="text-xs text-white/45">
            {new Date(order.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </span>
        </div>

        {canTrack && <LiveTrack orderId={order.id} token={token} />}

        <OrderTimeline order={order} />

        {order.rider_name && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-300">
                <Icon name="bike" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-white/45">Your rider</p>
                <p className="truncate font-semibold text-white">{order.rider_name}</p>
              </div>
            </div>
            {ACTIVE_STATUSES.includes(order.status) && <ContactLinks phone={order.rider_phone} phoneLabel="Call" />}
          </div>
        )}

        {ACTIVE_STATUSES.includes(order.status) && order.restaurant_phone && (
          <ContactLinks phone={order.restaurant_phone} phoneLabel="Call restaurant" />
        )}

        <div className="space-y-2 rounded-xl bg-white/[0.04] p-4 ring-1 ring-white/10 text-sm">
          {order.items.map((line) => (
            <div key={line.menu_item_id} className="flex justify-between gap-3">
              <span className="min-w-0 text-white/80">
                <span className="font-semibold text-white">{line.quantity}×</span> {line.name}
              </span>
              <span className="shrink-0 text-white/80">{money(line.line_total_usd)}</span>
            </div>
          ))}
          <div className="space-y-1.5 border-t border-white/10 pt-2 text-white/60">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotalUsd)}</span></div>
            <div className="flex justify-between"><span>Delivery fee</span><span>{money(feeUsd)}</span></div>
            {order.tip_usd > 0 && <div className="flex justify-between"><span>Tip for rider</span><span>{money(order.tip_usd)}</span></div>}
          </div>
          <div className="flex items-baseline justify-between border-t border-white/10 pt-2">
            <span className="font-bold text-white">Total, cash on delivery</span>
            <span className="text-right">
              <span className="block font-display text-lg font-bold text-white">{money(order.total_usd)}</span>
              <span className="block text-xs text-white/45">{ssp(order.total_ssp)}</span>
            </span>
          </div>
        </div>

        <div className="space-y-1 text-sm">
          <p className="text-white/45">Deliver to</p>
          <p className="text-white">{order.delivery_address}</p>
          {order.notes && <p className="text-white/60">Note: {order.notes}</p>}
        </div>

        {order.status === "delivered" && !order.customer_rated && (
          <RateOrder order={order} token={token} toast={toast} onDone={onChanged} />
        )}
        {order.status === "delivered" && order.customer_rated && (
          <p className="flex items-center gap-2 rounded-xl bg-green-500/10 px-4 py-3 text-sm text-green-300">
            <Icon name="check-circle" className="h-5 w-5" />
            Thanks, you rated this order.
          </p>
        )}

        {CANCELLABLE.includes(order.status) &&
          (confirmingCancel ? (
            <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
              <p className="text-sm font-semibold text-red-200">Cancel this order? The restaurant will stop preparing it.</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfirmingCancel(false)} className={BTN.secondary}>
                  Keep order
                </button>
                <button type="button" onClick={cancel} disabled={busy} className={`${BTN.small} bg-red-600 text-sm text-white hover:bg-red-500`}>
                  {busy ? "Cancelling…" : "Yes, cancel"}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmingCancel(true)} className={`${BTN.danger} w-full`}>
              Cancel order
            </button>
          ))}

        {!ACTIVE_STATUSES.includes(order.status) && (
          <button type="button" onClick={onReorder} className={`${BTN.primary} w-full`}>
            <Icon name="refresh" className="h-4 w-4" />
            Order this again
          </button>
        )}
      </div>
    </Sheet>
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

  if (!track) return <div className="h-52 animate-pulse rounded-2xl bg-white/[0.04]" aria-label="Loading live map" />;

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
        <MapView center={center} zoom={14} markers={markers} follow={!!track.rider_location} className="h-52 w-full" />
      </div>
      <p className="flex items-center gap-2 text-xs text-white/50">
        <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" aria-hidden />
        {track.rider_location
          ? `${track.rider_name ?? "Your rider"} · updated ${timeAgo(track.rider_location.recorded_at)}`
          : "Waiting for your rider to share their location…"}
      </p>
    </div>
  );
}

function RateOrder({ order, token, toast, onDone }: { order: Order; token: string; toast: ToastFn; onDone: () => Promise<void> }) {
  const [riderStars, setRiderStars] = useState(5);
  const [foodStars, setFoodStars] = useState(5);
  const [tip, setTip] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const tipUsd = tip ? Number(tip) : 0;
    if (!(tipUsd >= 0) || tipUsd > 1000) return toast("Enter a tip between $0 and $1,000", "error");
    setBusy(true);
    try {
      await api(`/api/orders/${order.id}/rate`, {
        token,
        body: {
          rider_stars: order.rider_id ? riderStars : undefined,
          restaurant_stars: foodStars,
          comment: comment.trim() || undefined,
          tip_usd: tipUsd,
        },
      });
      toast("Thanks for your feedback!");
      await onDone();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
      <p className="font-display text-lg font-bold text-white">How was it?</p>
      {order.rider_id && <StarRow label={`Rider · ${order.rider_name ?? "your rider"}`} value={riderStars} onChange={setRiderStars} />}
      <StarRow label={`Food · ${order.restaurant_name}`} value={foodStars} onChange={setFoodStars} />
      <div>
        <label htmlFor={`comment-${order.id}`} className="mb-1.5 block text-sm font-medium text-white/75">
          Comment (optional)
        </label>
        <textarea
          id={`comment-${order.id}`}
          rows={2}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/15"
        />
      </div>
      {order.rider_id && (
        <div>
          <p className="mb-1.5 text-sm font-medium text-white/75">Tip your rider (USD)</p>
          <div className="flex gap-2">
            {["0", "0.5", "1", "2"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTip(t === "0" ? "" : t)}
                aria-pressed={(tip || "0") === t}
                className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition ${
                  (tip || "0") === t ? "bg-orange-600 text-white" : "bg-white/[0.06] text-white/75 ring-1 ring-white/10"
                }`}
              >
                {t === "0" ? "None" : money(Number(t))}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" onClick={submit} disabled={busy} className={`${BTN.primary} w-full`}>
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

