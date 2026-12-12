"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, money, ssp } from "@/lib/client";
import { ORDER_TRANSITIONS } from "@/lib/orderTransitions";
import type { ToastFn } from "@/components/app/Toast";
import { Icon } from "@/components/ui/Icon";
import { BTN, Card, Empty, ErrorNote, Segments, Spinner, Stat, StatusPill, errorText } from "@/components/app/ui";
import { ContactLinks, OrderTimeline, orderRef, timeAgo, type Order } from "@/components/app/orders";

type Stats = { today: number; revenue_usd: number; revenue_ssp: number };

type Stage = "new" | "kitchen" | "ready" | "done";

const STAGE_OF: Record<string, Stage> = {
  pending: "new",
  confirmed: "kitchen",
  preparing: "kitchen",
  ready_for_pickup: "ready",
  out_for_delivery: "ready",
  delivered: "done",
  cancelled: "done",
};

const EMPTY_TEXT: Record<Stage, [string, string]> = {
  new: ["No new orders", "New orders appear here and you'll get an alert."],
  kitchen: ["Kitchen is clear", "Accepted orders you are preparing show here."],
  ready: ["Nothing waiting", "Orders ready for a rider and out for delivery show here."],
  done: ["No finished orders yet", "Delivered and cancelled orders show here."],
};

/** Restaurants move an order forward through these steps; riders handle delivery. */
const NEXT_ACTION: Record<string, { status: string; label: string }> = {
  pending: { status: "confirmed", label: "Accept order" },
  confirmed: { status: "preparing", label: "Start preparing" },
  preparing: { status: "ready_for_pickup", label: "Ready for pickup" },
};

export function OrdersTab({
  token,
  toast,
  focusOrderId,
  onFocusHandled,
}: {
  token: string;
  toast: ToastFn;
  focusOrderId?: string | null;
  onFocusHandled?: () => void;
}) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("new");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const knownPending = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([
        api<{ orders: Order[] }>("/api/orders?limit=100", { token }),
        api<Stats>("/api/restaurant/stats", { token }),
      ]);
      setOrders(o.orders);
      setStats(s);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token]);

  useEffect(() => {
    load();
    const id = setInterval(load, 15_000);
    return () => clearInterval(id);
  }, [load]);

  // Alert on orders that arrive while the tab is open (not on first load).
  useEffect(() => {
    if (!orders) return;
    const pending = new Set(orders.filter((o) => o.status === "pending").map((o) => o.id));
    if (knownPending.current) {
      const fresh = [...pending].filter((id) => !knownPending.current!.has(id)).length;
      if (fresh > 0) {
        toast(fresh === 1 ? "New order received" : `${fresh} new orders received`);
        navigator.vibrate?.([200, 100, 200]);
      }
    }
    knownPending.current = pending;
  }, [orders, toast]);

  // On first load, open the busiest stage that needs attention.
  useEffect(() => {
    if (!orders) return;
    const firstWithWork = (["new", "kitchen", "ready"] as Stage[]).find((st) => orders.some((o) => STAGE_OF[o.status] === st));
    if (firstWithWork) setStage(firstWithWork);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders === null]);

  useEffect(() => {
    if (!focusOrderId || !orders) return;
    const target = orders.find((o) => o.id === focusOrderId);
    if (target) {
      setStage(STAGE_OF[target.status] ?? "done");
      setExpanded(target.id);
    }
    onFocusHandled?.();
  }, [focusOrderId, orders, onFocusHandled]);

  async function setStatus(order: Order, status: string) {
    setBusy(order.id);
    try {
      await api(`/api/orders/${order.id}/status`, {
        token,
        body: status === "cancelled" ? { status, reason: "Cancelled by restaurant" } : { status },
      });
      setConfirming(null);
      toast(
        status === "cancelled"
          ? `Order ${orderRef(order.id)} cancelled`
          : status === "ready_for_pickup"
            ? "Marked ready. Nearby riders can now take it."
            : `Order ${orderRef(order.id)} updated`,
      );
      await load();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  if (error && !orders) return <ErrorNote message={error} />;
  if (!orders || !stats) return <Spinner label="Loading orders" />;

  const count = (st: Stage) => orders.filter((o) => STAGE_OF[o.status] === st).length;
  const list = orders.filter((o) => STAGE_OF[o.status] === stage);
  // Oldest first while orders are live, so the longest-waiting customer is on top.
  if (stage !== "done") list.reverse();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Today" value={String(stats.today)} />
        <Stat label="Revenue" value={money(stats.revenue_usd)} tone="good" />
        <Stat label="SSP" value={ssp(stats.revenue_ssp)} />
      </div>

      <Segments
        label="Order stage"
        value={stage}
        onChange={setStage}
        options={[
          { id: "new", label: "New", count: count("new") },
          { id: "kitchen", label: "In the kitchen", count: count("kitchen") },
          { id: "ready", label: "Ready & out", count: count("ready") },
          { id: "done", label: "Done" },
        ]}
      />

      {list.length === 0 ? (
        <Empty icon="receipt" title={EMPTY_TEXT[stage][0]} text={EMPTY_TEXT[stage][1]} />
      ) : (
        <ul className="space-y-3">
          {list.map((order) => {
            const next = NEXT_ACTION[order.status];
            const canCancel = (ORDER_TRANSITIONS[order.status] ?? []).includes("cancelled");
            const working = busy === order.id;
            const isNew = order.status === "pending";
            const open = expanded === order.id;

            return (
              <li key={order.id}>
                <Card className={`space-y-3 ${isNew ? "!bg-orange-500/[0.08] !ring-orange-500/40" : ""}`}>
                  <button type="button" onClick={() => setExpanded(open ? null : order.id)} className="w-full text-left" aria-expanded={open}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-xs text-white/45">
                          <span className="font-mono">{orderRef(order.id)}</span>· {timeAgo(order.created_at)}
                        </p>
                        <p className="mt-0.5 truncate font-bold text-white">{order.customer_name}</p>
                      </div>
                      <StatusPill status={order.status} />
                    </div>
                    <ul className="mt-3 space-y-1 text-sm">
                      {order.items.map((line) => (
                        <li key={line.menu_item_id} className="flex gap-2 text-white/85">
                          <span className="w-7 shrink-0 font-bold text-orange-400">{line.quantity}×</span>
                          <span className="min-w-0">{line.name}</span>
                        </li>
                      ))}
                    </ul>
                    {order.notes && <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-200">Note: {order.notes}</p>}
                  </button>

                  {open && (
                    <div className="space-y-3 border-t border-white/5 pt-3">
                      <OrderTimeline order={order} />
                      <div className="space-y-1 text-sm text-white/60">
                        <p>Deliver to: {order.delivery_address}</p>
                        {order.rider_name && <p>Rider: {order.rider_name}</p>}
                      </div>
                      {STAGE_OF[order.status] !== "done" && (
                        <div className="flex flex-wrap gap-2">
                          <ContactLinks phone={order.customer_phone} phoneLabel="Call customer" />
                          {order.rider_name && <ContactLinks phone={order.rider_phone} phoneLabel="Call rider" />}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-baseline justify-between gap-3 border-t border-white/5 pt-3">
                    <span className="font-bold text-white">{money(order.total_usd)}</span>
                    <span className="text-xs text-white/50">{ssp(order.total_ssp)} · cash on delivery</span>
                  </div>

                  {order.status === "ready_for_pickup" && (
                    <p className="flex items-center gap-2 text-sm text-teal-300">
                      <Icon name="bike" className="h-4 w-4" />
                      Waiting for a rider to collect
                    </p>
                  )}

                  {(next || canCancel) &&
                    (confirming === order.id ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-red-500/10 px-3 py-2.5">
                        <span className="text-sm font-medium text-red-300">Cancel this order?</span>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setConfirming(null)} className={BTN.small + " text-white/75 hover:bg-white/10"}>
                            Keep
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatus(order, "cancelled")}
                            disabled={working}
                            className={BTN.small + " bg-red-600 text-white hover:bg-red-500"}
                          >
                            Cancel order
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        {next && (
                          <button
                            type="button"
                            onClick={() => setStatus(order, next.status)}
                            disabled={working}
                            className={`${isNew ? BTN.primary : BTN.dark} flex-1`}
                          >
                            {working ? "Updating…" : next.label}
                          </button>
                        )}
                        {canCancel && (
                          <button type="button" onClick={() => setConfirming(order.id)} className={BTN.small + " px-4 text-red-400 hover:bg-red-500/10"}>
                            {isNew ? "Decline" : "Cancel"}
                          </button>
                        )}
                      </div>
                    ))}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
