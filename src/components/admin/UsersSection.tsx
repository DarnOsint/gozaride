"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, money, ssp } from "@/lib/client";
import { useAuth } from "@/context/AuthContext";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Empty, ErrorNote, INPUT, SearchInput, Segments, Spinner, StatusPill, errorText, initials } from "@/components/app/ui";
import { ContactLinks, orderRef, timeAgo, type Order } from "@/components/app/orders";
import { Icon } from "@/components/ui/Icon";
import { Dot, KPI, Panel, Pager, ROW, TABLE, TD, TH, TableCard, fmtDate } from "./ui";

type Row = {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
  usd_balance: number;
  order_count: number;
};

type Detail = {
  user: Row & { default_currency: string; referral_code: string | null; ssp_balance: number; loyalty_points: number };
  stats: { orders: number; delivered: number; cancelled: number; value_usd: number };
  orders: Order[];
  profile: Record<string, unknown> | null;
};

type RoleFilter = "all" | "customer" | "rider" | "restaurant" | "admin";

const ROLE_BADGE: Record<string, string> = {
  customer: "bg-sky-500/10 text-sky-300",
  rider: "bg-green-500/10 text-green-300",
  restaurant: "bg-violet-500/10 text-violet-300",
  admin: "bg-orange-500/15 text-orange-300",
};

export function RoleBadge({ role }: { role: string }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${ROLE_BADGE[role] ?? "bg-white/10 text-white/70"}`}>{role}</span>;
}

export function UsersSection({ token, toast }: { token: string; toast: ToastFn }) {
  const [role, setRole] = useState<RoleFilter>("all");
  const [state, setState] = useState<"any" | "active" | "inactive">("any");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ users: Row[]; counts: Record<string, number>; pagination: { total: number; page: number; total_pages: number } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  useEffect(() => setPage(1), [role, state, query]);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "50" });
    if (role !== "all") params.set("role", role);
    if (state !== "any") params.set("state", state);
    if (query) params.set("q", query);
    try {
      setData(await api(`/api/admin/users?${params}`, { token }));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token, role, state, query, page]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <Segments
            label="Role"
            value={role}
            onChange={setRole}
            options={[
              { id: "all", label: "Everyone", count: total },
              { id: "customer", label: "Customers", count: counts.customer },
              { id: "rider", label: "Riders", count: counts.rider },
              { id: "restaurant", label: "Restaurants", count: counts.restaurant },
              { id: "admin", label: "Admins", count: counts.admin },
            ]}
          />
        </div>
        <button type="button" onClick={() => setCreating(true)} className={`${BTN.primary} shrink-0`}>
          <Icon name="plus" className="h-4 w-4" />
          Add admin
        </button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="sm:flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone" />
        </div>
        <select value={state} onChange={(e) => setState(e.target.value as typeof state)} aria-label="Account state" className={`${INPUT} sm:w-48`}>
          <option value="any">Any state</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
      </div>

      {error && !data ? (
        <ErrorNote message={error} />
      ) : !data ? (
        <Spinner label="Loading users" />
      ) : data.users.length === 0 ? (
        <Empty icon="user" title="No users found" text={query ? `Nothing matches "${query}".` : "Nobody in this group yet."} />
      ) : (
        <>
          <TableCard>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>Name</th>
                  <th className={TH}>Contact</th>
                  <th className={TH}>Role</th>
                  <th className={TH}>Status</th>
                  <th className={`${TH} text-right`}>Orders</th>
                  <th className={`${TH} text-right`}>Wallet</th>
                  <th className={TH}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} className={`${ROW} cursor-pointer`} onClick={() => setOpenId(u.id)}>
                    <td className={TD}>
                      <button type="button" onClick={() => setOpenId(u.id)} className="flex items-center gap-3 text-left">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-xs font-bold text-white/80">{initials(u.full_name)}</span>
                        <span className="font-medium text-white">{u.full_name}</span>
                      </button>
                    </td>
                    <td className={TD}>
                      <span className="block text-white/80">{u.email ?? "—"}</span>
                      <span className="text-xs text-white/45">{u.phone ?? ""}</span>
                    </td>
                    <td className={TD}><RoleBadge role={u.role} /></td>
                    <td className={TD}><Dot on={u.is_active} label={u.is_active ? "Active" : "Deactivated"} /></td>
                    <td className={`${TD} text-right text-white/80`}>{u.order_count}</td>
                    <td className={`${TD} text-right text-white/80`}>{u.usd_balance > 0 ? money(u.usd_balance) : "—"}</td>
                    <td className={`${TD} text-white/60`}>{new Date(u.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/45">{data.pagination.total.toLocaleString("en-US")} {data.pagination.total === 1 ? "person" : "people"}</span>
            <Pager page={data.pagination.page} totalPages={data.pagination.total_pages} onPage={setPage} />
          </div>
        </>
      )}

      {openId && <UserPanel id={openId} token={token} toast={toast} onClose={() => setOpenId(null)} onChanged={load} />}
      {creating && (
        <CreateAdminPanel
          token={token}
          toast={toast}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            setRole("admin");
            load();
          }}
        />
      )}
    </div>
  );
}

export function UserPanel({ id, token, toast, onClose, onChanged }: { id: string; token: string; toast: ToastFn; onClose: () => void; onChanged: () => void }) {
  const { user: me } = useAuth();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Detail>(`/api/admin/users/${id}`, { token })
      .then(setDetail)
      .catch((e) => setError(errorText(e)));
  }, [id, token]);
  useEffect(load, [load]);

  async function toggle(next: boolean) {
    setBusy(true);
    try {
      await api(`/api/admin/users/${id}/toggle`, { token, body: { is_active: next } });
      toast(next ? "Account reactivated" : "Account deactivated. They are signed out on their next request.");
      setConfirming(false);
      load();
      onChanged();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  const u = detail?.user;
  const p = detail?.profile as Record<string, string | number | boolean | null> | null;

  return (
    <Panel title={u?.full_name ?? "User"} subtitle={u ? `${u.role} · joined ${new Date(u.created_at).toLocaleDateString()}` : undefined} onClose={onClose}>
      {error ? (
        <ErrorNote message={error} />
      ) : !detail || !u ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <RoleBadge role={u.role} />
            <Dot on={u.is_active} label={u.is_active ? "Active" : "Deactivated"} />
            <span className="text-xs text-white/45">Last sign-in {u.last_login_at ? timeAgo(u.last_login_at) : "never"}</span>
          </div>

          <section className="space-y-2 rounded-xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/10">
            <div className="flex justify-between gap-3"><span className="text-white/50">Email</span><span className="truncate text-white">{u.email ?? "—"}</span></div>
            <div className="flex justify-between gap-3"><span className="text-white/50">Phone</span><span className="text-white">{u.phone ?? "—"}</span></div>
            <div className="flex justify-between gap-3"><span className="text-white/50">Currency</span><span className="uppercase text-white">{u.default_currency}</span></div>
            {u.referral_code && <div className="flex justify-between gap-3"><span className="text-white/50">Referral code</span><span className="font-mono text-white">{u.referral_code}</span></div>}
            {u.phone && <div className="pt-1"><ContactLinks phone={u.phone} phoneLabel="Call" /></div>}
          </section>

          {u.role !== "admin" && (
            <div className="grid grid-cols-2 gap-3">
              <KPI label="Orders" value={String(detail.stats.orders)} hint={`${detail.stats.delivered} delivered · ${detail.stats.cancelled} cancelled`} />
              <KPI label={u.role === "customer" ? "Spent" : u.role === "rider" ? "Delivered value" : "Sales"} value={money(detail.stats.value_usd)} tone="good" />
              <KPI label="Wallet" value={money(u.usd_balance)} hint={ssp(u.ssp_balance)} tone="accent" />
              <KPI label="Points" value={u.loyalty_points.toLocaleString("en-US")} />
            </div>
          )}

          {p && u.role === "rider" && (
            <section className="space-y-2 rounded-xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">Rider</h3>
              <div className="flex justify-between"><span className="text-white/50">Status</span><Dot on={Boolean(p.is_online)} label={p.is_online ? "Online" : "Offline"} /></div>
              <div className="flex justify-between"><span className="text-white/50">Vehicle</span><span className="text-white">{(p.vehicle_type as string) ?? "Not set"} {p.plate_number ? `· ${p.plate_number}` : ""}</span></div>
              <div className="flex justify-between"><span className="text-white/50">Rating</span><span className="text-white">{Number(p.rating_count) > 0 ? `${Number(p.rating_avg).toFixed(1)} ★ (${p.rating_count})` : "No ratings yet"}</span></div>
            </section>
          )}
          {p && u.role === "restaurant" && (
            <section className="space-y-2 rounded-xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">Restaurant</h3>
              <div className="flex justify-between gap-3"><span className="text-white/50">Name</span><span className="text-white">{p.restaurant_name as string}</span></div>
              <div className="flex justify-between gap-3"><span className="text-white/50">Address</span><span className="truncate text-white">{(p.address as string) ?? "Not set"}</span></div>
              <div className="flex justify-between"><span className="text-white/50">Open for orders</span><Dot on={Boolean(p.is_open)} label={p.is_open ? "Open" : "Closed"} /></div>
              <div className="flex justify-between"><span className="text-white/50">Pickup location</span><span className={p.latitude === null ? "text-amber-300" : "text-white"}>{p.latitude === null ? "Missing" : "Set"}</span></div>
            </section>
          )}

          {detail.orders.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45">Recent orders</h3>
              <ul className="divide-y divide-white/5 rounded-xl bg-white/[0.03] ring-1 ring-white/10">
                {detail.orders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-white/50">{orderRef(o.id)} · {fmtDate(o.created_at)}</p>
                      <p className="truncate text-white">{u.role === "restaurant" ? o.customer_name : o.restaurant_name}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-semibold text-white">{money(o.total_usd)}</span>
                      <StatusPill status={o.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {u.id !== me?.id && (
            <section className="border-t border-white/10 pt-5">
              {!u.is_active ? (
                <button type="button" onClick={() => toggle(true)} disabled={busy} className={`${BTN.success} w-full`}>
                  {busy ? "Saving…" : "Reactivate account"}
                </button>
              ) : confirming ? (
                <div className="space-y-3 rounded-xl bg-red-500/10 p-4 ring-1 ring-red-500/30">
                  <p className="text-sm font-semibold text-red-200">
                    Deactivate {u.full_name}? They are signed out and cannot sign in again until reactivated
                    {u.role === "restaurant" ? ", and their restaurant disappears from the app" : ""}.
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirming(false)} className={`${BTN.secondary} flex-1`}>Keep active</button>
                    <button type="button" onClick={() => toggle(false)} disabled={busy} className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50">
                      {busy ? "Saving…" : "Deactivate"}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirming(true)} className={`${BTN.danger} w-full`}>
                  Deactivate account
                </button>
              )}
            </section>
          )}
        </div>
      )}
    </Panel>
  );
}

function CreateAdminPanel({ token, toast, onClose, onCreated }: { token: string; toast: ToastFn; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 12) return setError("Admin passwords need at least 12 characters");
    setBusy(true);
    setError(null);
    try {
      await api("/api/admin/users", { token, body: { full_name: name.trim(), email: email.trim(), password } });
      toast(`${name.trim()} can now sign in as an admin`);
      onCreated();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Add an admin" subtitle="Admins can see and change everything on Gozaride." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="admin-name" className="mb-1.5 block text-sm font-medium text-white/75">Full name</label>
          <input id="admin-name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} required minLength={2} />
        </div>
        <div>
          <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-white/75">Email</label>
          <input id="admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} required autoComplete="off" />
        </div>
        <div>
          <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-white/75">Temporary password</label>
          <input id="admin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT} required autoComplete="new-password" />
          <p className="mt-1.5 text-xs text-white/45">At least 12 characters. Share it privately and ask them to change it from Profile.</p>
        </div>
        {error && <ErrorNote message={error} />}
        <button type="submit" disabled={busy} className={`${BTN.primary} w-full py-3.5`}>
          {busy ? "Creating…" : "Create admin"}
        </button>
      </form>
    </Panel>
  );
}
