"use client";

import { money } from "@/lib/client";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Spinner } from "@/components/app/ui";
import { KPI } from "./ui";

export type Analytics = {
  users: { by_role: Record<string, number>; total: number };
  orders: {
    by_status: Record<string, number>;
    total: number;
    delivered: number;
    gmv_usd: number;
    delivery_fees_usd: number;
    commission_usd: number;
    active: number;
  };
  today: { orders: number; delivered: number; cancelled: number; gmv_usd: number; commission_usd: number };
  daily: { day: string; orders: number; delivered: number; gmv_usd: number }[];
  attention: { stale_pending: number; unclaimed_ready: number; long_delivery: number; restaurants_no_location: number };
  riders_online: number;
  new_users_week: number;
  payouts: { pending: number; pending_usd: number; settled: number; settled_usd: number };
};

type Go = (section: "orders" | "payouts" | "restaurants" | "pricing", filter?: string) => void;

const STATUS_ORDER = ["pending", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "cancelled"];
const STATUS_BAR: Record<string, string> = {
  pending: "bg-amber-400",
  confirmed: "bg-blue-400",
  preparing: "bg-violet-400",
  ready_for_pickup: "bg-teal-400",
  out_for_delivery: "bg-orange-400",
  delivered: "bg-green-400",
  cancelled: "bg-red-400",
};

export function OverviewSection({ data, rate, go }: { data: Analytics | null; rate: number | null; go: Go }) {
  if (!data) return <Spinner label="Loading overview" />;

  type Issue = { icon: IconName; text: string; count: number; action: () => void };
  const allIssues: Issue[] = [
    { icon: "alert", text: "No exchange rate set: customers cannot order", count: rate === null ? 1 : 0, action: () => go("pricing") },
    { icon: "clock", text: "orders waiting over 15 min for the restaurant", count: data.attention.stale_pending, action: () => go("orders", "pending") },
    { icon: "bike", text: "ready orders with no rider for 15+ min", count: data.attention.unclaimed_ready, action: () => go("orders", "ready_for_pickup") },
    { icon: "map", text: "deliveries running over an hour", count: data.attention.long_delivery, action: () => go("orders", "out_for_delivery") },
    { icon: "wallet", text: `payout requests to settle (${money(data.payouts.pending_usd)})`, count: data.payouts.pending, action: () => go("payouts") },
    { icon: "store", text: "restaurants without a pickup location", count: data.attention.restaurants_no_location, action: () => go("restaurants") },
  ];
  const issues = allIssues.filter((i) => i.count > 0);

  const maxDay = Math.max(1, ...data.daily.map((d) => d.orders));
  const statusTotal = Math.max(1, data.orders.total);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">Today</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KPI label="Orders" value={String(data.today.orders)} hint={`${data.today.delivered} delivered · ${data.today.cancelled} cancelled`} />
          <KPI label="Sales delivered" value={money(data.today.gmv_usd)} tone="good" />
          <KPI label="Commission" value={money(data.today.commission_usd)} tone="accent" />
          <KPI label="Live now" value={String(data.orders.active)} hint={`${data.riders_online} rider${data.riders_online === 1 ? "" : "s"} online`} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">Orders, last 14 days</h2>
          <div className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
            <div className="flex h-44 items-end gap-1.5" role="img" aria-label="Orders per day for the last 14 days">
              {data.daily.map((d) => (
                <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
                  <div
                    className="flex w-full flex-col justify-end overflow-hidden rounded-t-md bg-white/10"
                    style={{ height: `${(d.orders / maxDay) * 100}%`, minHeight: d.orders ? 4 : 0 }}
                  >
                    <div className="w-full bg-gradient-to-t from-orange-600 to-orange-400" style={{ height: `${d.orders ? (d.delivered / d.orders) * 100 : 0}%` }} />
                  </div>
                  <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-2 py-1 text-[11px] text-white ring-1 ring-white/10 group-hover:block">
                    {d.orders} orders · {money(d.gmv_usd)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-white/35">
              <span>{data.daily[0] ? new Date(`${data.daily[0].day}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</span>
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-orange-500" />Delivered</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-white/15" />Other</span>
              </span>
              <span>Today</span>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">Needs attention</h2>
          {issues.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl bg-green-500/10 p-5 text-sm text-green-300 ring-1 ring-green-500/20">
              <Icon name="check-circle" className="h-6 w-6 shrink-0" />
              Everything is running smoothly.
            </div>
          ) : (
            <ul className="space-y-2">
              {issues.map((i) => (
                <li key={i.text}>
                  <button
                    type="button"
                    onClick={i.action}
                    className="flex w-full items-center gap-3 rounded-2xl bg-amber-500/[0.08] p-4 text-left text-sm ring-1 ring-amber-500/20 transition hover:bg-amber-500/[0.12]"
                  >
                    <Icon name={i.icon} className="h-5 w-5 shrink-0 text-amber-300" />
                    <span className="flex-1 text-white/85">
                      {i.text.startsWith("No ") ? i.text : <><span className="font-bold text-white">{i.count}</span> {i.text}</>}
                    </span>
                    <Icon name="chevron" className="h-4 w-4 text-white/40" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">All time</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KPI label="Delivered orders" value={data.orders.delivered.toLocaleString("en-US")} hint={`${data.orders.total.toLocaleString("en-US")} placed`} />
          <KPI label="Sales delivered" value={money(data.orders.gmv_usd)} tone="good" />
          <KPI label="Commission earned" value={money(data.orders.commission_usd)} tone="accent" hint={`of ${money(data.orders.delivery_fees_usd)} delivery fees`} />
          <KPI label="Payouts settled" value={money(data.payouts.settled_usd)} hint={`${data.payouts.settled} payouts`} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">Orders by status</h2>
          <div className="space-y-4 rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
            <div className="flex h-3 overflow-hidden rounded-full bg-white/5">
              {STATUS_ORDER.map((s) => (
                <span key={s} className={STATUS_BAR[s]} style={{ width: `${((data.orders.by_status[s] ?? 0) / statusTotal) * 100}%` }} />
              ))}
            </div>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {STATUS_ORDER.map((s) => (
                <li key={s}>
                  <button type="button" onClick={() => go("orders", s)} className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-0.5 hover:bg-white/5">
                    <span className="flex items-center gap-2 text-white/70">
                      <span className={`h-2.5 w-2.5 rounded-sm ${STATUS_BAR[s]}`} />
                      {ORDER_STATUS_LABEL[s]}
                    </span>
                    <span className="font-semibold text-white">{data.orders.by_status[s] ?? 0}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">People</h2>
          <div className="grid grid-cols-2 gap-3">
            <KPI label="Customers" value={String(data.users.by_role.customer ?? 0)} />
            <KPI label="Restaurants" value={String(data.users.by_role.restaurant ?? 0)} />
            <KPI label="Riders" value={String(data.users.by_role.rider ?? 0)} hint={`${data.riders_online} online now`} />
            <KPI label="New this week" value={String(data.new_users_week)} tone="good" />
          </div>
        </section>
      </div>
    </div>
  );
}
