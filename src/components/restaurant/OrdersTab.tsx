"use client";

import { useCallback, useEffect, useState } from "react";
import { api, money, ssp } from "@/lib/client";
import { ORDER_STATUS_LABEL, ORDER_TRANSITIONS } from "@/lib/orderTransitions";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, ErrorNote, Spinner, Stat, StatusPill, errorText } from "@/components/app/ui";

type Order = {
  id: string;
  status: string;
  total_usd: number;
  total_ssp: number;
  customer_name: string;
  delivery_address: string;
  notes: string | null;
  rider_name: string | null;
  created_at: string;
  items: { name: string; quantity: number }[];
};

type Stats = { today: number; revenue_usd: number; revenue_ssp: number };

// Restaurants may move an order forward, never into delivery states.
const RESTAURANT_STEPS = new Set(["confirmed", "preparing", "ready_for_pickup", "cancelled"]);

export function OrdersTab({ token, toast }: { token: string; toast: ToastFn }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([
        api<{ orders: Order[] }>("/api/orders?limit=50", { token }),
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
    const id = setInterval(load, 20_000);
    return () => clearInterval(id);
  }, [load]);

  async function setStatus(order: Order, status: string) {
    setBusy(order.id);
    try {
      await api(`/api/orders/${order.id}/status`, {
        token,
        body: status === "cancelled" ? { status, reason: "Cancelled by restaurant" } : { status },
      });
      setConfirming(null);
      toast(status === "cancelled" ? "Order cancelled" : `Order marked ${(ORDER_STATUS_LABEL[status] ?? status).toLowerCase()}`);
      await load();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  if (error && !orders) return <ErrorNote message={error} />;
  if (!orders || !stats) return <Spinner label="Loading orders" />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Today" value={String(stats.today)} />
        <Stat label="Revenue" value={money(stats.revenue_usd)} tone="good" />
        <Stat label="SSP" value={ssp(stats.revenue_ssp)} />
      </div>

      {orders.length === 0 ? (
        <Empty icon="receipt" title="No orders yet" text="New orders appear here automatically." />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const next = (ORDER_TRANSITIONS[order.status] ?? []).filter((s) => RESTAURANT_STEPS.has(s) && s !== "cancelled");
            const canCancel = (ORDER_TRANSITIONS[order.status] ?? []).includes("cancelled");
            const working = busy === order.id;

            return (
              <Card key={order.id} className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">
                      {order.customer_name} · {order.items.length} item{order.items.length === 1 ? "" : "s"}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-white/60">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </p>
                  </div>
                  <StatusPill status={order.status} />
                </div>

                <div className="space-y-1 text-sm text-white/60">
                  <p>Deliver to: {order.delivery_address}</p>
                  {order.notes && <p>Note: {order.notes}</p>}
                  {order.rider_name && <p>Rider: {order.rider_name}</p>}
                </div>

                <div className="flex items-baseline justify-between gap-3 border-t border-white/5 pt-3">
                  <span className="font-bold text-white">{money(order.total_usd)}</span>
                  <span className="text-xs text-white/50">{ssp(order.total_ssp)} · cash on delivery</span>
                </div>

                {(next.length > 0 || canCancel) &&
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
                          className={BTN.small + " bg-red-600 text-white hover:bg-red-700"}
                        >
                          Cancel order
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {next.map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setStatus(order, status)}
                          disabled={working}
                          className={`${BTN.primary} flex-1`}
                        >
                          {working ? "Updating…" : `Mark ${(ORDER_STATUS_LABEL[status] ?? status).toLowerCase()}`}
                        </button>
                      ))}
                      {canCancel && (
                        <button type="button" onClick={() => setConfirming(order.id)} className={BTN.small + " text-red-400 hover:bg-red-500/10"}>
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
