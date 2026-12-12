"use client";

import { useCallback, useEffect, useState } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/context/AuthContext";
import { api, money, ssp } from "@/lib/client";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";

type User = {
  id: string;
  email: string | null;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

type Order = {
  id: string;
  status: string;
  customer_name: string;
  restaurant_name: string;
  rider_name: string | null;
  total_usd: number;
  total_ssp: number;
  created_at: string;
};

type Payout = {
  id: string;
  rider_name: string;
  rider_email: string | null;
  amount_usd: number;
  status: string;
  created_at: string;
};

type Analytics = {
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
  payouts: { pending: number; pending_usd: number; settled: number; settled_usd: number };
};

type Settings = { commission_rate: number };

function AdminPanel({ token }: { token: string }) {
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [rate, setRate] = useState<{ ssp_per_usd: number } | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [newRate, setNewRate] = useState("");
  const [newCommission, setNewCommission] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; note: string } | null>(null);

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      api<{ users: User[] }>("/api/admin/users?limit=100", { token }),
      api<{ orders: Order[] }>("/api/orders?limit=50", { token }),
      api<{ payouts: Payout[] }>("/api/admin/payouts?status=pending", { token }),
      api<Analytics>("/api/admin/analytics", { token }),
      api<{ ssp_per_usd: number }>("/api/rates", {}),
      api<Settings>("/api/admin/settings", { token }),
    ]);
    const [u, o, p, a, r, s] = results;
    if (u.status === "fulfilled") setUsers(u.value.users);
    if (o.status === "fulfilled") setOrders(o.value.orders);
    if (p.status === "fulfilled") setPayouts(p.value.payouts);
    if (a.status === "fulfilled") setAnalytics(a.value);
    if (r.status === "fulfilled") setRate(r.value);
    else setRate(null);
    if (s.status === "fulfilled") setSettings(s.value);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(label: string, fn: () => Promise<unknown>, done: string) {
    setBusy(label);
    setMessage(null);
    try {
      await fn();
      setMessage(done);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  function setNewRateValue() {
    const val = Number(newRate);
    if (!val || val < 1 || val > 1_000_000) return setMessage("Enter a valid rate (e.g. 1500)");
    run(
      "rate",
      async () => {
        await api("/api/admin/rates", { token, body: { ssp_per_usd: val, note: "set from admin panel" } });
        setNewRate("");
      },
      "Exchange rate updated",
    );
  }

  function setCommission() {
    const val = Number(newCommission) / 100;
    if (!(val >= 0 && val <= 0.9)) return setMessage("Commission must be between 0% and 90%");
    run(
      "commission",
      async () => {
        await api("/api/admin/settings", { token, body: { commission_rate: val } });
        setNewCommission("");
      },
      "Commission rate updated (applies to new orders)",
    );
  }

  function toggleUser(id: string, active: boolean) {
    run(`user-${id}`, () => api(`/api/admin/users/${id}/toggle`, { token, body: { is_active: active } }), "User updated");
  }

  function settle(id: string, action: "settle" | "reject", note?: string) {
    setRejecting(null);
    run(
      `payout-${id}`,
      () => api(`/api/admin/payouts/${id}`, { token, body: { action, note: note?.trim() || undefined } }),
      action === "settle" ? "Payout marked as settled" : "Payout rejected and funds returned",
    );
  }

  const card = "rounded-2xl bg-white/[0.04] p-6 ring-1 ring-white/10";
  const th = "p-3 font-medium";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display tracking-tight mb-6 text-2xl font-bold">Admin Panel</h1>

      {message && <p role="status" className="mb-6 rounded-lg bg-orange-500/10 px-4 py-2 text-sm text-white/90">{message}</p>}

      {analytics && (
        <div className="mb-8 grid gap-4 md:grid-cols-4">
          <Stat label="Users" value={String(analytics.users.total)} />
          <Stat label="Delivered orders" value={String(analytics.orders.delivered)} />
          <Stat label="Order value (USD)" value={money(analytics.orders.gmv_usd)} />
          <Stat label="Commission earned (USD)" value={money(analytics.orders.commission_usd)} />
          <Stat label="Active orders" value={String(analytics.orders.active)} />
          <Stat label="Payouts pending" value={`${analytics.payouts.pending} · ${money(analytics.payouts.pending_usd)}`} />
          <Stat label="Payouts settled" value={money(analytics.payouts.settled_usd)} />
          <Stat label="Delivery fees (USD)" value={money(analytics.orders.delivery_fees_usd)} />
        </div>
      )}

      <div className="mb-8 grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-display tracking-tight mb-4 text-xl font-bold">Exchange rate (SSP per USD)</h2>
          <div className="flex flex-wrap items-end gap-3">
            <input
              type="number"
              step="0.0001"
              min="1"
              max="1000000"
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              className="max-w-xs flex-1 rounded-xl border border-white/15 px-4 py-3 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 bg-white/[0.04] text-white placeholder:text-white/35"
              placeholder="e.g. 1500"
            />
            <button onClick={setNewRateValue} disabled={busy === "rate"} className="rounded-xl bg-orange-600 px-6 py-3 font-medium text-white hover:bg-orange-700 disabled:opacity-50">
              Set rate
            </button>
          </div>
          <p className="mt-3 text-sm text-white/60">
            {rate ? `Current: ${ssp(rate.ssp_per_usd)} per USD` : "No rate set yet. Orders and menus are unavailable until one is set."}
          </p>
        </section>

        <section className={card}>
          <h2 className="font-display tracking-tight mb-4 text-xl font-bold">Commission on delivery fees</h2>
          <div className="flex flex-wrap items-end gap-3">
            <input
              type="number"
              step="0.5"
              min="0"
              max="90"
              value={newCommission}
              onChange={(e) => setNewCommission(e.target.value)}
              className="max-w-xs flex-1 rounded-xl border border-white/15 px-4 py-3 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 bg-white/[0.04] text-white placeholder:text-white/35"
              placeholder="e.g. 20"
            />
            <button onClick={setCommission} disabled={busy === "commission"} className="rounded-xl bg-orange-600 px-6 py-3 font-medium text-white hover:bg-orange-700 disabled:opacity-50">
              Save %
            </button>
          </div>
          <p className="mt-3 text-sm text-white/60">
            {settings ? `Current: ${(settings.commission_rate * 100).toFixed(1)}% of each delivery fee. Stored per order.` : "Loading…"}
          </p>
        </section>
      </div>

      <section className="mb-8">
        <h2 className="font-display tracking-tight mb-4 text-xl font-bold">Payout requests</h2>
        {payouts.length === 0 && <p className="text-white/50">No payouts awaiting settlement.</p>}
        <ul className="space-y-2">
          {payouts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-4 ring-1 ring-white/10">
              <div>
                <p className="font-medium">{p.rider_name} <span className="text-sm text-white/50">{p.rider_email}</span></p>
                <p className="text-sm text-white/60">{money(p.amount_usd)} · {new Date(p.created_at).toLocaleString()}</p>
              </div>
              {rejecting?.id === p.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    value={rejecting.note}
                    onChange={(e) => setRejecting({ id: p.id, note: e.target.value })}
                    placeholder="Reason (optional)"
                    className="w-48 rounded-xl border border-white/15 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 bg-white/[0.04] text-white placeholder:text-white/35"
                  />
                  <button onClick={() => settle(p.id, "reject", rejecting.note)} disabled={busy === `payout-${p.id}`} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
                    Confirm reject
                  </button>
                  <button onClick={() => setRejecting(null)} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-white/75 hover:bg-white/[0.04]">
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex gap-3">
                  <button onClick={() => settle(p.id, "settle")} disabled={busy === `payout-${p.id}`} className="rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50">
                    Mark settled
                  </button>
                  <button onClick={() => setRejecting({ id: p.id, note: "" })} disabled={busy === `payout-${p.id}`} className="rounded-xl bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/15 disabled:opacity-50">
                    Reject
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="font-display tracking-tight mb-4 text-xl font-bold">Users</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10">
                <th className={th}>Name</th>
                <th className={th}>Email</th>
                <th className={th}>Role</th>
                <th className={th}>Status</th>
                <th className={th}>Joined</th>
                <th className={th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-white/5">
                  <td className="p-3">{u.full_name}</td>
                  <td className="p-3">{u.email ?? "—"}</td>
                  <td className="p-3 capitalize">{u.role}</td>
                  <td className="p-3">
                    <span className={u.is_active ? "text-green-400" : "text-red-400"}>{u.is_active ? "Active" : "Inactive"}</span>
                  </td>
                  <td className="p-3">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="p-3">
                    {u.role !== "admin" && (
                      <button
                        onClick={() => toggleUser(u.id, !u.is_active)}
                        className={u.is_active ? "text-red-400 hover:underline" : "text-green-400 hover:underline"}
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="font-display tracking-tight mb-4 text-xl font-bold">Recent orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10">
                <th className={th}>ID</th>
                <th className={th}>Restaurant</th>
                <th className={th}>Customer</th>
                <th className={th}>Rider</th>
                <th className={th}>Status</th>
                <th className={th}>Total</th>
                <th className={th}>Placed</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-white/5">
                  <td className="p-3 font-mono text-xs">{o.id.slice(0, 8)}…</td>
                  <td className="p-3">{o.restaurant_name}</td>
                  <td className="p-3">{o.customer_name}</td>
                  <td className="p-3">{o.rider_name ?? "—"}</td>
                  <td className="p-3">{ORDER_STATUS_LABEL[o.status] ?? o.status}</td>
                  <td className="p-3">{money(o.total_usd)}</td>
                  <td className="p-3">{new Date(o.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
      <p className="text-sm text-white/60">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

export default function AdminPage() {
  const { token } = useAuth();
  return <RequireRole roles={["admin"]}>{() => <AdminPanel token={token!} />}</RequireRole>;
}
