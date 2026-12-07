"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError, money, ssp } from "@/lib/client";
import { ORDER_STATUS_LABEL, ORDER_TRANSITIONS } from "@/lib/orderTransitions";

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price_usd: number;
  price_ssp: number;
  category: string;
  image_url: string | null;
  stock_quantity: number;
  is_active: boolean;
};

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
  items: Array<{ name: string; quantity: number }>;
};

type Profile = {
  restaurant_name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  is_open: boolean;
};

type ItemForm = {
  name: string;
  description: string;
  price_usd: string;
  category: string;
  image_url: string;
  stock_quantity: string;
  is_active: boolean;
};

const EMPTY_FORM: ItemForm = {
  name: "",
  description: "",
  price_usd: "",
  category: "main",
  image_url: "",
  stock_quantity: "0",
  is_active: true,
};

const CATEGORIES = ["main", "side", "drink", "dessert", "other"];

// Restaurants may move an order forward, never to delivery states.
const RESTAURANT_STEPS = new Set(["confirmed", "preparing", "ready_for_pickup", "cancelled"]);

const btn = "rounded-xl px-4 py-2 text-sm font-medium";
const input = "mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30";

function RestaurantDashboard({ token }: { token: string }) {
  const [tab, setTab] = useState<"orders" | "menu" | "profile">("orders");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState({ today: 0, revenue_usd: 0, revenue_ssp: 0 });
  const [rate, setRate] = useState<number | null>(null);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [confirmingHide, setConfirmingHide] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ItemForm>(EMPTY_FORM);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const report = (e: unknown) => setError(e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong");

  const loadAll = useCallback(async () => {
    try {
      const [m, pr, o, s, r] = await Promise.all([
        api<{ menu_items: MenuItem[] }>("/api/restaurant/menu", { token }),
        api<{ profile: Profile | null }>("/api/restaurant/profile", { token }),
        api<{ orders: Order[] }>("/api/orders?limit=50", { token }),
        api<{ today: number; revenue_usd: number; revenue_ssp: number }>("/api/restaurant/stats", { token }),
        api<{ ssp_per_usd: number }>("/api/rates", {}).catch(() => null),
      ]);
      setItems(m.menu_items);
      setProfile(pr.profile);
      setOrders(o.orders);
      setStats(s);
      setRate(r?.ssp_per_usd ?? null);
    } catch (e) {
      report(e);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const id = setInterval(() => {
      api<{ orders: Order[] }>("/api/orders?limit=50", { token })
        .then((o) => setOrders(o.orders))
        .catch(() => {});
    }, 20000);
    return () => clearInterval(id);
  }, [token]);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function openEdit(m: MenuItem) {
    setEditing(m);
    setForm({
      name: m.name,
      description: m.description ?? "",
      price_usd: String(m.price_usd),
      category: m.category,
      image_url: m.image_url ?? "",
      stock_quantity: String(m.stock_quantity),
      is_active: m.is_active,
    });
    setShowForm(true);
  }

  async function saveItem(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price_usd: Number(form.price_usd),
      category: form.category,
      image_url: form.image_url.trim() || undefined,
      stock_quantity: Number(form.stock_quantity),
      is_active: form.is_active,
    };
    try {
      if (editing) {
        await api(`/api/restaurant/menu/${editing.id}`, { token, method: "PUT", body: payload });
        setNotice("Menu item updated");
      } else {
        await api("/api/restaurant/menu", { token, body: payload });
        setNotice("Menu item added");
      }
      setShowForm(false);
      await loadAll();
    } catch (err) {
      report(err);
    }
  }

  async function hideItem(m: MenuItem) {
    setConfirmingHide(null);
    try {
      await api(`/api/restaurant/menu/${m.id}`, { token, method: "DELETE" });
      setNotice(`"${m.name}" is now hidden from customers`);
      await loadAll();
    } catch (err) {
      report(err);
    }
  }

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    try {
      await api("/api/restaurant/profile", {
        token,
        method: "PUT",
        body: {
          restaurant_name: String(f.get("restaurant_name") ?? "").trim(),
          address: String(f.get("address") ?? "").trim() || undefined,
          latitude: Number(f.get("latitude")),
          longitude: Number(f.get("longitude")),
          is_open: f.get("is_open") === "on",
        },
      });
      setNotice("Restaurant profile saved");
      await loadAll();
    } catch (err) {
      report(err);
    }
  }

  async function setOrderStatus(order: Order, status: string) {
    setError(null);
    try {
      await api(`/api/orders/${order.id}/status`, {
        token,
        body: status === "cancelled" ? { status, reason: "Cancelled by restaurant" } : { status },
      });
      await loadAll();
    } catch (err) {
      report(err);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold">{profile?.restaurant_name ?? "Restaurant dashboard"}</h1>
      {profile && profile.latitude === null && (
        <p className="mb-4 rounded-lg bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Set your restaurant location in the Profile tab before customers can order.
        </p>
      )}
      {rate === null && (
        <p className="mb-4 rounded-lg bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          The exchange rate has not been set yet, so menu items cannot be priced.
        </p>
      )}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Stat label="Orders today" value={String(stats.today)} />
        <Stat label="Delivered revenue (USD)" value={money(stats.revenue_usd)} />
        <Stat label="Delivered revenue (SSP)" value={ssp(stats.revenue_ssp)} />
      </div>

      <nav className="mb-6 flex gap-2 border-b border-gray-200">
        {(["orders", "menu", "profile"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize ${
              tab === t ? "border-b-2 border-orange-600 text-orange-600" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-800">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      {tab === "orders" && (
        <section className="space-y-3">
          {orders.length === 0 && <p className="text-gray-500">No orders yet.</p>}
          {orders.map((o) => {
            const next = (ORDER_TRANSITIONS[o.status] ?? []).filter((s) => RESTAURANT_STEPS.has(s));
            return (
              <article key={o.id} className="rounded-2xl bg-white p-4 ring-1 ring-gray-200">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{o.customer_name} · {o.items.length} item(s)</p>
                    <p className="text-sm text-gray-600">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                    <p className="text-sm text-gray-500">Deliver to: {o.delivery_address}</p>
                    {o.notes && <p className="text-sm text-gray-500">Note: {o.notes}</p>}
                    {o.rider_name && <p className="text-sm text-gray-500">Rider: {o.rider_name}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{money(o.total_usd)}</p>
                    <p className="text-sm text-gray-500">{ssp(o.total_ssp)} · cash on delivery</p>
                    <p className="text-sm font-medium">{ORDER_STATUS_LABEL[o.status] ?? o.status}</p>
                  </div>
                </div>
                {next.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {next.map((s) => (
                      <button
                        key={s}
                        onClick={() => setOrderStatus(o, s)}
                        className={`${btn} ${s === "cancelled" ? "bg-red-50 text-red-700" : "bg-orange-600 text-white"}`}
                      >
                        {s === "cancelled" ? "Cancel order" : `Mark ${ORDER_STATUS_LABEL[s]?.toLowerCase() ?? s}`}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {tab === "menu" && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">Menu</h2>
            <button onClick={openNew} className={`${btn} bg-orange-600 text-white`}>Add item</button>
          </div>

          {showForm && (
            <form onSubmit={saveItem} className="mb-6 grid gap-4 rounded-2xl bg-white p-6 ring-1 ring-gray-200 md:grid-cols-2">
              <label className="md:col-span-2">
                <span className="text-sm font-medium">Name</span>
                <input required className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="md:col-span-2">
                <span className="text-sm font-medium">Description</span>
                <textarea className={input} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              <label>
                <span className="text-sm font-medium">Price (USD)</span>
                <input required type="number" min="0" step="0.01" className={input} value={form.price_usd} onChange={(e) => setForm({ ...form, price_usd: e.target.value })} />
                {rate && form.price_usd && (
                  <span className="text-xs text-gray-500">≈ {ssp(Number(form.price_usd) * rate)} at today&apos;s rate</span>
                )}
              </label>
              <label>
                <span className="text-sm font-medium">Stock (portions)</span>
                <input required type="number" min="0" step="1" className={input} value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} />
              </label>
              <label>
                <span className="text-sm font-medium">Category</span>
                <select className={input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-sm font-medium">Image URL (optional)</span>
                <input type="url" className={input} value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
              </label>
              <label className="flex items-center gap-2 md:col-span-2">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                <span className="text-sm">Visible to customers</span>
              </label>
              <div className="flex gap-3 md:col-span-2">
                <button type="submit" className={`${btn} bg-orange-600 text-white`}>{editing ? "Save changes" : "Add item"}</button>
                <button type="button" onClick={() => setShowForm(false)} className={`${btn} border border-gray-300`}>Cancel</button>
              </div>
            </form>
          )}

          <ul className="space-y-2">
            {items.length === 0 && <p className="text-gray-500">No menu items yet.</p>}
            {items.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 ring-1 ring-gray-200">
                <div>
                  <p className="font-medium">{m.name} <span className="text-xs text-gray-500">({m.category})</span></p>
                  <p className="text-sm text-gray-600">
                    {money(m.price_usd)} · {ssp(m.price_ssp)} · {m.stock_quantity} in stock {m.is_active ? "" : "· hidden"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => openEdit(m)} className="text-sm text-orange-600 hover:underline">Edit</button>
                  {m.is_active &&
                    (confirmingHide === m.id ? (
                      <span className="flex items-center gap-2 text-sm">
                        <button onClick={() => hideItem(m)} className="font-medium text-red-600 hover:underline">Confirm hide</button>
                        <button onClick={() => setConfirmingHide(null)} className="text-gray-500 hover:underline">Cancel</button>
                      </span>
                    ) : (
                      <button onClick={() => setConfirmingHide(m.id)} className="text-sm text-red-600 hover:underline">Hide</button>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === "profile" && (
        <ProfileForm key={profile?.restaurant_name ?? "new"} profile={profile} onSubmit={saveProfile} />
      )}
    </div>
  );
}

function ProfileForm({
  profile,
  onSubmit,
}: {
  profile: Profile | null;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const [lat, setLat] = useState(profile?.latitude?.toString() ?? "");
  const [lng, setLng] = useState(profile?.longitude?.toString() ?? "");

  function locate() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setLat(String(pos.coords.latitude));
        setLng(String(pos.coords.longitude));
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-xl gap-4 rounded-2xl bg-white p-6 ring-1 ring-gray-200">
      <label>
        <span className="text-sm font-medium">Restaurant name</span>
        <input name="restaurant_name" required minLength={2} defaultValue={profile?.restaurant_name ?? ""} className={input} />
      </label>
      <label>
        <span className="text-sm font-medium">Address</span>
        <input name="address" defaultValue={profile?.address ?? ""} className={input} />
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label>
          <span className="text-sm font-medium">Latitude</span>
          <input name="latitude" type="number" step="any" required value={lat} onChange={(e) => setLat(e.target.value)} className={input} />
        </label>
        <label>
          <span className="text-sm font-medium">Longitude</span>
          <input name="longitude" type="number" step="any" required value={lng} onChange={(e) => setLng(e.target.value)} className={input} />
        </label>
      </div>
      <button type="button" onClick={locate} className="justify-self-start text-sm text-orange-600 hover:underline">
        Use my current location for the restaurant
      </button>
      <label className="flex items-center gap-2">
        <input name="is_open" type="checkbox" defaultChecked={profile?.is_open ?? true} />
        <span className="text-sm">Accepting orders</span>
      </label>
      <button type="submit" className="justify-self-start rounded-xl bg-orange-600 px-5 py-2 font-medium text-white">Save profile</button>
    </form>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-gray-200">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

export default function RestaurantPage() {
  const { token } = useAuth();
  return <RequireRole roles={["restaurant"]}>{() => <RestaurantDashboard token={token!} />}</RequireRole>;
}
