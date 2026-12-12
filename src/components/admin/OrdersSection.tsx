"use client";

import { useCallback, useEffect, useState } from "react";
import { api, money, ssp } from "@/lib/client";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Empty, ErrorNote, INPUT, SearchInput, Segments, Spinner, StatusPill, errorText } from "@/components/app/ui";
import { ACTIVE_STATUSES, ContactLinks, OrderTimeline, itemSummary, orderRef, orderUsd, timeAgo, type Order } from "@/components/app/orders";
import { Panel, Pager, ROW, TABLE, TD, TH, TableCard, fmtDate } from "./ui";

type Counts = Record<string, number>;
type Page = { orders: Order[]; counts: Counts; pagination: { total: number; page: number; total_pages: number } };

const FILTERS = ["active", "pending", "ready_for_pickup", "out_for_delivery", "delivered", "cancelled", "all"] as const;
type Filter = (typeof FILTERS)[number];

export function OrdersSection({
  token,
  toast,
  initialFilter,
  onChanged,
}: {
  token: string;
  toast: ToastFn;
  initialFilter?: string;
  onChanged: () => void;
}) {
  const [filter, setFilter] = useState<Filter>(FILTERS.includes(initialFilter as Filter) ? (initialFilter as Filter) : "active");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState<Order | null>(null);

  // Debounce typing so each keystroke does not hit the API.
  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => setPage(1), [filter, query]);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "30" });
    if (filter !== "all") params.set("status", filter);
    if (query) params.set("q", query);
    try {
      setData(await api<Page>(`/api/admin/orders?${params}`, { token }));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token, filter, query, page]);

  useEffect(() => {
    load();
    const id = setInterval(load, 20_000);
    return () => clearInterval(id);
  }, [load]);

  const counts = data?.counts ?? {};

  // Keep the open panel in step with list refreshes; it stays open even when the
  // order leaves the current filter (for example after it is cancelled).
  useEffect(() => {
    if (!opened || !data) return;
    const fresh = data.orders.find((o) => o.id === opened.id);
    if (fresh && fresh !== opened) setOpened(fresh);
  }, [data, opened]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <Segments
            label="Order status"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "active", label: "Live", count: counts.active },
              { id: "pending", label: "Pending", count: counts.pending },
              { id: "ready_for_pickup", label: "Awaiting rider", count: counts.ready_for_pickup },
              { id: "out_for_delivery", label: "On the way", count: counts.out_for_delivery },
              { id: "delivered", label: "Delivered" },
              { id: "cancelled", label: "Cancelled" },
              { id: "all", label: "All" },
            ]}
          />
        </div>
        <div className="lg:w-80">
          <SearchInput value={search} onChange={setSearch} placeholder="Search id, customer, restaurant, rider" />
        </div>
      </div>

      {error && !data ? (
        <ErrorNote message={error} />
      ) : !data ? (
        <Spinner label="Loading orders" />
      ) : data.orders.length === 0 ? (
        <Empty icon="receipt" title="No orders here" text={query ? `Nothing matches "${query}".` : "Orders in this state will appear here."} />
      ) : (
        <>
          <TableCard>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>Order</th>
                  <th className={TH}>Customer</th>
                  <th className={TH}>Restaurant</th>
                  <th className={TH}>Rider</th>
                  <th className={TH}>Status</th>
                  <th className={`${TH} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o.id} className={`${ROW} cursor-pointer`} onClick={() => setOpened(o)}>
                    <td className={TD}>
                      <button type="button" className="text-left" onClick={() => setOpened(o)}>
                        <span className="block font-mono text-xs font-semibold text-white">{orderRef(o.id)}</span>
                        <span className="text-xs text-white/45">{timeAgo(o.created_at)}</span>
                      </button>
                    </td>
                    <td className={TD}>
                      <span className="block font-medium text-white">{o.customer_name}</span>
                      <span className="block max-w-[14rem] truncate text-xs text-white/45">{itemSummary(o)}</span>
                    </td>
                    <td className={`${TD} text-white/80`}>{o.restaurant_name || "—"}</td>
                    <td className={`${TD} text-white/80`}>{o.rider_name ?? <span className="text-white/35">—</span>}</td>
                    <td className={TD}>
                      <StatusPill status={o.status} />
                    </td>
                    <td className={`${TD} text-right`}>
                      <span className="block font-semibold text-white">{money(o.total_usd)}</span>
                      <span className="text-xs text-white/45">{ssp(o.total_ssp)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/45">{data.pagination.total.toLocaleString("en-US")} {data.pagination.total === 1 ? "order" : "orders"}</span>
            <Pager page={data.pagination.page} totalPages={data.pagination.total_pages} onPage={setPage} />
          </div>
        </>
      )}

      {opened && (
        <OrderPanel
          order={opened}
          token={token}
          toast={toast}
          onClose={() => setOpened(null)}
          onChanged={async () => {
            const id = opened.id;
            const [fresh] = await Promise.all([api<{ order: Order }>(`/api/orders/${id}`, { token }).catch(() => null), load()]);
            if (fresh) setOpened(fresh.order);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function OrderPanel({
  order,
  token,
  toast,
  onClose,
  onChanged,
}: {
  order: Order;
  token: string;
  toast: ToastFn;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [action, setAction] = useState<"cancel" | "unassign" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const feeUsd = orderUsd(order, order.delivery_fee_ssp);
  const commission = Math.round(feeUsd * order.commission_rate * 100) / 100;
  const live = ACTIVE_STATUSES.includes(order.status);

  async function submit() {
    if (!action) return;
    if (reason.trim().length < 3) return toast("Add a short reason; it is shown to the people involved", "error");
    setBusy(true);
    try {
      await api(`/api/admin/orders/${order.id}`, { token, body: { action, reason: reason.trim() } });
      toast(action === "cancel" ? `Order ${orderRef(order.id)} cancelled` : "Rider removed. The order is waiting for a new rider.");
      setAction(null);
      setReason("");
      await onChanged();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={`Order ${orderRef(order.id)}`} subtitle={`Placed ${fmtDate(order.created_at)}`} onClose={onClose}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <StatusPill status={order.status} />
          <span className="font-display text-2xl font-bold">{money(order.total_usd)}</span>
        </div>

        <OrderTimeline order={order} />

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">People</h3>
          {[
            { role: "Customer", name: order.customer_name, phone: order.customer_phone },
            { role: "Restaurant", name: order.restaurant_name, phone: order.restaurant_phone },
            { role: "Rider", name: order.rider_name, phone: order.rider_phone },
          ].map((p) => (
            <div key={p.role} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
              <div className="min-w-0">
                <p className="text-xs text-white/45">{p.role}</p>
                <p className="truncate font-semibold text-white">{p.name || <span className="font-normal text-white/40">Not assigned</span>}</p>
                {p.phone && <p className="text-xs text-white/50">{p.phone}</p>}
              </div>
              {p.phone && <ContactLinks phone={p.phone} phoneLabel="Call" />}
            </div>
          ))}
        </section>

        <section className="space-y-2 rounded-xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/10">
          {order.items.map((line) => (
            <div key={line.menu_item_id} className="flex justify-between gap-3">
              <span className="text-white/80">
                <span className="font-semibold text-white">{line.quantity}×</span> {line.name}
              </span>
              <span className="text-white/80">{money(line.line_total_usd)}</span>
            </div>
          ))}
          <div className="space-y-1.5 border-t border-white/10 pt-2 text-white/60">
            <div className="flex justify-between"><span>Food subtotal</span><span>{money(orderUsd(order, order.subtotal_ssp))}</span></div>
            <div className="flex justify-between"><span>Delivery fee</span><span>{money(feeUsd)}</span></div>
            <div className="flex justify-between"><span>Platform commission</span><span className="text-orange-300">{money(commission)}</span></div>
            <div className="flex justify-between"><span>Rider earnings{order.tip_usd > 0 ? " (incl. tip)" : ""}</span><span className="text-green-300">{money(order.rider_earnings_usd)}</span></div>
            <div className="flex justify-between"><span>Rate locked at order</span><span>{ssp(order.exchange_rate_ssp_per_usd)} / $1</span></div>
          </div>
          <div className="flex justify-between border-t border-white/10 pt-2 font-semibold text-white">
            <span>Cash collected</span>
            <span>{money(order.total_usd)} · {ssp(order.total_ssp)}</span>
          </div>
        </section>

        <section className="space-y-1 text-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">Delivery</h3>
          <p className="text-white">{order.delivery_address}</p>
          {order.notes && <p className="text-white/60">Note: {order.notes}</p>}
          <ContactLinks phoneLabel="" lat={order.delivery_lat} lng={order.delivery_lng} />
        </section>

        {live && (
          <section className="space-y-3 border-t border-white/10 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">Step in</h3>
            {action ? (
              <div className={`space-y-3 rounded-xl p-4 ring-1 ${action === "cancel" ? "bg-red-500/10 ring-red-500/30" : "bg-amber-500/10 ring-amber-500/30"}`}>
                <p className="text-sm font-semibold text-white">
                  {action === "cancel"
                    ? "Cancel this order? Stock returns to the menu and everyone is notified."
                    : `Take this delivery back from ${order.rider_name}? Another rider can then collect it.`}
                </p>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason (shown to the customer, restaurant and rider)"
                  aria-label="Reason"
                  className={INPUT}
                />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAction(null)} className={`${BTN.secondary} flex-1`}>
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={submit}
                    disabled={busy}
                    className={`flex-1 ${action === "cancel" ? "rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50" : BTN.primary}`}
                  >
                    {busy ? "Saving…" : action === "cancel" ? "Cancel order" : "Take back"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {order.status === "out_for_delivery" && (
                  <button type="button" onClick={() => setAction("unassign")} className={BTN.secondary}>
                    Take back from rider
                  </button>
                )}
                <button type="button" onClick={() => setAction("cancel")} className={BTN.danger}>
                  Cancel order
                </button>
              </div>
            )}
          </section>
        )}

        {order.status === "cancelled" && order.cancel_reason && (
          <p className="text-sm text-white/50">Reason: {order.cancel_reason}</p>
        )}
        <p className="text-xs text-white/30">Order id {order.id} · {ORDER_STATUS_LABEL[order.status]}</p>
      </div>
    </Panel>
  );
}
