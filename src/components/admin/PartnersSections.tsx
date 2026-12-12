"use client";

import { useCallback, useEffect, useState } from "react";
import { api, money } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { Empty, ErrorNote, SearchInput, Segments, Spinner, errorText } from "@/components/app/ui";
import { orderRef, timeAgo } from "@/components/app/orders";
import { Icon } from "@/components/ui/Icon";
import { Dot, ROW, TABLE, TD, TH, TableCard } from "./ui";
import { UserPanel } from "./UsersSection";

type Restaurant = {
  id: string;
  restaurant_name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  is_open: boolean;
  rating_avg: number;
  rating_count: number;
  owner_name: string;
  phone: string | null;
  is_active: boolean;
  menu_items: number;
  sold_out: number;
  delivered: number;
  active_orders: number;
  sales_usd: number;
};

type Rider = {
  id: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  is_online: boolean;
  vehicle_type: string | null;
  plate_number: string | null;
  rating_avg: number;
  rating_count: number;
  location_updated_at: string | null;
  usd_balance: number;
  delivered: number;
  earned_usd: number;
  active_order_id: string | null;
};

function useSearch() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  return { search, setSearch, query };
}

export function RestaurantsSection({ token, toast }: { token: string; toast: ToastFn }) {
  const { search, setSearch, query } = useSearch();
  const [filter, setFilter] = useState<"all" | "open" | "closed" | "setup">("all");
  const [items, setItems] = useState<Restaurant[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ restaurants: Restaurant[] }>(`/api/admin/restaurants${query ? `?q=${encodeURIComponent(query)}` : ""}`, { token });
      setItems(d.restaurants);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token, query]);
  useEffect(() => {
    load();
  }, [load]);

  async function setOpen(r: Restaurant, isOpen: boolean) {
    setBusy(r.id);
    try {
      await api(`/api/admin/restaurants/${r.id}`, { token, body: { is_open: isOpen } });
      toast(`${r.restaurant_name} is now ${isOpen ? "open" : "closed"} for orders`);
      await load();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  if (error && !items) return <ErrorNote message={error} />;
  if (!items) return <Spinner label="Loading restaurants" />;

  const needsSetup = (r: Restaurant) => r.latitude === null || r.menu_items === 0;
  const shown = items.filter((r) =>
    filter === "open" ? r.is_open && r.is_active : filter === "closed" ? !r.is_open || !r.is_active : filter === "setup" ? needsSetup(r) : true,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="min-w-0 lg:flex-1">
          <Segments
            label="Restaurant filter"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: "All", count: items.length },
              { id: "open", label: "Open", count: items.filter((r) => r.is_open && r.is_active).length },
              { id: "closed", label: "Closed", count: items.filter((r) => !r.is_open || !r.is_active).length },
              { id: "setup", label: "Needs setup", count: items.filter(needsSetup).length },
            ]}
          />
        </div>
        <div className="lg:w-80">
          <SearchInput value={search} onChange={setSearch} placeholder="Search restaurant, owner or area" />
        </div>
      </div>

      {shown.length === 0 ? (
        <Empty icon="store" title="No restaurants here" text="Restaurants appear once they sign up." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => (
            <li key={r.id} className={`flex flex-col rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10 ${r.is_active ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={() => setOpenId(r.id)} className="min-w-0 text-left">
                  <p className="truncate font-display text-lg font-bold text-white hover:text-orange-300">{r.restaurant_name}</p>
                  <p className="truncate text-sm text-white/50">{r.owner_name}{r.phone ? ` · ${r.phone}` : ""}</p>
                </button>
                {r.is_active ? <Dot on={r.is_open} label={r.is_open ? "Open" : "Closed"} /> : <span className="text-xs font-semibold text-red-300">Deactivated</span>}
              </div>
              <p className="mt-1 truncate text-sm text-white/40">{r.address ?? "No address"}</p>

              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/[0.04] py-2.5">
                  <dt className="text-[11px] uppercase tracking-wider text-white/40">Menu</dt>
                  <dd className="font-semibold text-white">{r.menu_items}</dd>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2.5">
                  <dt className="text-[11px] uppercase tracking-wider text-white/40">Delivered</dt>
                  <dd className="font-semibold text-white">{r.delivered}</dd>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2.5">
                  <dt className="text-[11px] uppercase tracking-wider text-white/40">Sales</dt>
                  <dd className="font-semibold text-green-300">{money(r.sales_usd)}</dd>
                </div>
              </dl>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-white/70">
                  {r.rating_count > 0 ? `${r.rating_avg.toFixed(1)} ★ (${r.rating_count})` : "No ratings"}
                </span>
                {r.active_orders > 0 && <span className="rounded-full bg-orange-500/15 px-2.5 py-1 text-orange-300">{r.active_orders} live</span>}
                {r.sold_out > 0 && <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-amber-300">{r.sold_out} sold out</span>}
                {r.latitude === null && <span className="rounded-full bg-red-500/10 px-2.5 py-1 text-red-300">No pickup location</span>}
                {r.menu_items === 0 && <span className="rounded-full bg-red-500/10 px-2.5 py-1 text-red-300">Empty menu</span>}
              </div>

              <div className="mt-auto flex gap-2 pt-4">
                <button type="button" onClick={() => setOpenId(r.id)} className="flex-1 rounded-xl bg-white/[0.06] px-3 py-2.5 text-sm font-semibold text-white ring-1 ring-white/10 hover:bg-white/10">
                  Details
                </button>
                {r.is_active && (
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => setOpen(r, !r.is_open)}
                    className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                      r.is_open ? "bg-red-500/10 text-red-300 hover:bg-red-500/15" : "bg-green-600 text-white hover:bg-green-500"
                    }`}
                  >
                    {r.is_open ? "Close for orders" : "Open for orders"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {openId && <UserPanel id={openId} token={token} toast={toast} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}

export function RidersSection({ token, toast, onOpenOrders }: { token: string; toast: ToastFn; onOpenOrders: () => void }) {
  const { search, setSearch, query } = useSearch();
  const [filter, setFilter] = useState<"all" | "online" | "busy" | "offline">("all");
  const [items, setItems] = useState<Rider[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ riders: Rider[] }>(`/api/admin/riders${query ? `?q=${encodeURIComponent(query)}` : ""}`, { token });
      setItems(d.riders);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token, query]);
  useEffect(() => {
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [load]);

  if (error && !items) return <ErrorNote message={error} />;
  if (!items) return <Spinner label="Loading riders" />;

  const shown = items.filter((r) =>
    filter === "online" ? r.is_online : filter === "busy" ? Boolean(r.active_order_id) : filter === "offline" ? !r.is_online : true,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="min-w-0 lg:flex-1">
          <Segments
            label="Rider filter"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: "All", count: items.length },
              { id: "online", label: "Online", count: items.filter((r) => r.is_online).length },
              { id: "busy", label: "Delivering", count: items.filter((r) => r.active_order_id).length },
              { id: "offline", label: "Offline" },
            ]}
          />
        </div>
        <div className="lg:w-80">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone or plate" />
        </div>
      </div>

      {shown.length === 0 ? (
        <Empty icon="bike" title="No riders here" text="Riders appear once they sign up." />
      ) : (
        <TableCard>
          <table className={TABLE}>
            <thead>
              <tr>
                <th className={TH}>Rider</th>
                <th className={TH}>Status</th>
                <th className={TH}>Vehicle</th>
                <th className={TH}>Now</th>
                <th className={`${TH} text-right`}>Delivered</th>
                <th className={`${TH} text-right`}>Earned</th>
                <th className={`${TH} text-right`}>Wallet</th>
                <th className={`${TH} text-right`}>Rating</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={`${ROW} cursor-pointer ${r.is_active ? "" : "opacity-60"}`} onClick={() => setOpenId(r.id)}>
                  <td className={TD}>
                    <button type="button" onClick={() => setOpenId(r.id)} className="text-left">
                      <span className="block font-medium text-white">{r.full_name}</span>
                      <span className="text-xs text-white/45">{r.phone ?? "No phone"}</span>
                    </button>
                  </td>
                  <td className={TD}>
                    {r.is_active ? <Dot on={r.is_online} label={r.is_online ? "Online" : "Offline"} /> : <span className="text-xs font-semibold text-red-300">Deactivated</span>}
                    {r.location_updated_at && <span className="block text-[11px] text-white/35">seen {timeAgo(r.location_updated_at)}</span>}
                  </td>
                  <td className={`${TD} text-white/75`}>
                    {r.vehicle_type ?? <span className="text-white/35">Not set</span>}
                    {r.plate_number && <span className="block font-mono text-xs text-white/45">{r.plate_number}</span>}
                  </td>
                  <td className={TD}>
                    {r.active_order_id ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenOrders();
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-2.5 py-1 text-xs font-semibold text-orange-300"
                      >
                        <Icon name="bike" className="h-3.5 w-3.5" />
                        {orderRef(r.active_order_id)}
                      </button>
                    ) : (
                      <span className="text-xs text-white/35">Idle</span>
                    )}
                  </td>
                  <td className={`${TD} text-right text-white/80`}>{r.delivered}</td>
                  <td className={`${TD} text-right text-green-300`}>{money(r.earned_usd)}</td>
                  <td className={`${TD} text-right text-white/80`}>{money(r.usd_balance)}</td>
                  <td className={`${TD} text-right text-white/80`}>{r.rating_count > 0 ? `${r.rating_avg.toFixed(1)} ★` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {openId && <UserPanel id={openId} token={token} toast={toast} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}
