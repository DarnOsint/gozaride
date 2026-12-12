import { Icon } from "@/components/ui/Icon";

export type OrderLine = {
  menu_item_id: string;
  name: string;
  quantity: number;
  unit_price_usd: number;
  line_total_usd: number;
  line_total_ssp: number;
};

/** An order as returned by the orders API (see ORDER_SELECT). */
export type Order = {
  id: string;
  restaurant_id: string;
  customer_id: string;
  rider_id: string | null;
  status: string;
  subtotal_ssp: number;
  delivery_fee_ssp: number;
  total_ssp: number;
  total_usd: number;
  exchange_rate_ssp_per_usd: number;
  commission_rate: number;
  tip_usd: number;
  delivery_address: string;
  delivery_lat: number | null;
  delivery_lng: number | null;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  notes: string | null;
  created_at: string;
  confirmed_at: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  customer_name: string;
  customer_phone: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  restaurant_phone: string | null;
  restaurant_name: string;
  customer_rated: boolean;
  rider_earnings_usd: number;
  rider_earnings_ssp: number;
  items: OrderLine[];
};

export const ACTIVE_STATUSES = ["pending", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery"];

/** Short, human order reference: the first block of the UUID. */
export function orderRef(id: string): string {
  return `#${id.slice(0, 6).toUpperCase()}`;
}

/** SSP amounts on an order converted back to USD at the order's locked rate. */
export function orderUsd(order: Order, sspAmount: number): number {
  return order.exchange_rate_ssp_per_usd > 0 ? Math.round((sspAmount / order.exchange_rate_ssp_per_usd) * 100) / 100 : 0;
}

export function itemSummary(order: Pick<Order, "items">): string {
  return order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ");
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** Turn-by-turn directions in the phone's maps app. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** Call and directions buttons that open the phone's dialler or maps app. */
export function ContactLinks({
  phone,
  phoneLabel,
  lat,
  lng,
}: {
  phone?: string | null;
  phoneLabel: string;
  lat?: number | null;
  lng?: number | null;
}) {
  const hasMap = lat !== null && lat !== undefined && lng !== null && lng !== undefined;
  if (!phone && !hasMap) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {phone && (
        <a
          href={telHref(phone)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
        >
          <Icon name="phone" className="h-4 w-4 text-green-400" />
          {phoneLabel}
        </a>
      )}
      {hasMap && (
        <a
          href={directionsUrl(lat, lng)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
        >
          <Icon name="map" className="h-4 w-4 text-sky-400" />
          Directions
        </a>
      )}
    </div>
  );
}

const STEPS: { status: string; label: string; at: keyof Order }[] = [
  { status: "pending", label: "Order placed", at: "created_at" },
  { status: "confirmed", label: "Confirmed by restaurant", at: "confirmed_at" },
  { status: "ready_for_pickup", label: "Ready for pickup", at: "ready_at" },
  { status: "out_for_delivery", label: "Rider on the way", at: "picked_up_at" },
  { status: "delivered", label: "Delivered", at: "delivered_at" },
];

const STEP_INDEX: Record<string, number> = {
  pending: 0,
  confirmed: 1,
  preparing: 1,
  ready_for_pickup: 2,
  out_for_delivery: 3,
  delivered: 4,
};

/** Vertical progress timeline with the time each step happened. */
export function OrderTimeline({ order }: { order: Order }) {
  if (order.status === "cancelled") {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
        <p className="font-semibold text-red-300">
          Cancelled{order.cancelled_at ? ` at ${clock(order.cancelled_at)}` : ""}
        </p>
        {order.cancel_reason && <p className="mt-0.5 text-red-300/80">{order.cancel_reason}</p>}
      </div>
    );
  }

  const current = STEP_INDEX[order.status] ?? 0;
  return (
    <ol className="space-y-0">
      {STEPS.map((step, i) => {
        const done = i < current || (i === current && order.status === "delivered");
        const active = i === current && order.status !== "delivered";
        const at = order[step.at] as string | null;
        const label = active && order.status === "preparing" ? "Being prepared" : step.label;
        return (
          <li key={step.status} className="relative flex gap-3 pb-4 last:pb-0">
            {i < STEPS.length - 1 && (
              <span
                className={`absolute left-[11px] top-6 h-[calc(100%-1.25rem)] w-0.5 ${i < current ? "bg-orange-500" : "bg-white/10"}`}
                aria-hidden
              />
            )}
            <span
              className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                done
                  ? "bg-orange-500 text-white"
                  : active
                    ? "bg-neutral-950 ring-2 ring-orange-500"
                    : "bg-neutral-900 ring-1 ring-white/15"
              }`}
              aria-hidden
            >
              {done && <Icon name="check" className="h-3.5 w-3.5" />}
              {active && <span className="h-2 w-2 animate-pulse rounded-full bg-orange-500" />}
            </span>
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
              <span className={`text-sm ${done || active ? "font-semibold text-white" : "text-white/40"}`}>{label}</span>
              {at && <span className="shrink-0 text-xs text-white/40">{clock(at)}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
