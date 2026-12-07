"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/context/AuthContext";
import { api, money, ssp } from "@/lib/client";
import { MapView } from "@/components/MapView";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";

type Order = {
  id: string;
  status: string;
  restaurant_name: string;
  customer_name: string;
  pickup_address: string | null;
  pickup_lat: number;
  pickup_lng: number;
  delivery_address: string;
  delivery_lat: number;
  delivery_lng: number;
  delivery_fee_ssp: number;
  total_usd: number;
  total_ssp: number;
  rider_earnings_usd: number;
  rider_earnings_ssp: number;
  items: Array<{ name: string; quantity: number }>;
  created_at: string;
};

type Earnings = {
  total_usd: number;
  total_ssp: number;
  week_usd: number;
  week_ssp: number;
};

type Payout = {
  id: string;
  amount_usd: number;
  status: string;
  description: string | null;
  created_at: string;
};

function RiderDashboard({ token }: { token: string }) {
  const [online, setOnline] = useState(false);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [readyOrders, setReadyOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [earnings, setEarnings] = useState<Earnings | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [payoutUsd, setPayoutUsd] = useState("");
  const [walletUsd, setWalletUsd] = useState<number | null>(null);

  const loadEarnings = useCallback(async () => {
    try {
      const [e, w] = await Promise.all([
        api<Earnings>("/api/rider/earnings", { token }),
        api<{ usd_balance: number }>("/api/wallet", { token }).catch(() => null),
      ]);
      setEarnings(e);
      setWalletUsd(w?.usd_balance ?? null);
    } catch {
      setEarnings(null);
    }
  }, [token]);

  const loadPayouts = useCallback(async () => {
    try {
      const data = await api<{ payouts: Payout[] }>("/api/rider/payouts", { token });
      setPayouts(data.payouts);
    } catch {
      setPayouts([]);
    }
  }, [token]);

  const loadOnline = useCallback(async () => {
    try {
      const res = await api<{ availability: { is_online: boolean } }>("/api/rider/availability", { token });
      setOnline(res.availability.is_online);
    } catch {
      setOnline(false);
    }
  }, [token]);

  const loadReady = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>("/api/orders/available", { token });
      setReadyOrders(data.orders);
    } catch {
      setReadyOrders([]);
    }
  }, [token]);

  const loadActive = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>("/api/orders?status=out_for_delivery&limit=1", { token });
      setActiveOrder(data.orders[0] ?? null);
    } catch {
      setActiveOrder(null);
    }
  }, [token]);

  const loadHistory = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>("/api/orders?status=delivered&limit=20", { token });
      setHistory(data.orders);
    } catch {
      setHistory([]);
    }
  }, [token]);

  useEffect(() => {
    loadOnline();
    loadHistory();
    loadEarnings();
    loadPayouts();
    loadActive();
  }, [loadOnline, loadHistory, loadEarnings, loadPayouts, loadActive]);

  useEffect(() => {
    if (!online) return;
    loadReady();
    const interval = setInterval(() => {
      loadReady();
      loadActive();
    }, 15000);
    return () => clearInterval(interval);
  }, [online, loadReady, loadActive]);

  // Keep the rider's position live while the page is open.
  useEffect(() => {
    if (!navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  const reportLocation = useCallback(async () => {
    if (!location) return;
    try {
      await api("/api/rider/location", { token, body: location });
    } catch {}
  }, [token, location]);

  useEffect(() => {
    if (!online || !location) return;
    reportLocation();
    const id = setInterval(reportLocation, 15000);
    return () => clearInterval(id);
  }, [online, location, reportLocation]);

  async function toggleOnline(next: boolean) {
    if (busy) return;
    setBusy("online");
    setMessage(null);
    try {
      await api("/api/rider/availability", { token, body: { is_online: next } });
      setOnline(next);
      if (next) loadReady();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not change status");
    } finally {
      setBusy(null);
    }
  }

  async function claim(id: string) {
    setBusy(`claim-${id}`);
    setMessage(null);
    try {
      await api(`/api/orders/${id}/claim`, { token, method: "POST" });
      await Promise.all([loadActive(), loadReady()]);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not take this order");
    } finally {
      setBusy(null);
    }
  }

  async function markDelivered(id: string) {
    setBusy("deliver");
    setMessage(null);
    try {
      await api(`/api/orders/${id}/status`, { token, body: { status: "delivered" } });
      setActiveOrder(null);
      await Promise.all([loadHistory(), loadEarnings()]);
      setMessage("Delivery complete. Cash collected and recorded to your wallet.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not complete the delivery");
    } finally {
      setBusy(null);
    }
  }

  async function requestPayout() {
    const usd = Number(payoutUsd);
    if (!usd || usd < 1) return setMessage("Enter a USD amount (minimum $1).");
    if (walletUsd !== null && usd > walletUsd) return setMessage(`Maximum payout is ${money(walletUsd)}.`);
    setBusy("payout");
    setMessage(null);
    try {
      await api("/api/rider/payout", { token, body: { usd } });
      setMessage(`Payout of ${money(usd)} requested. An admin will settle it.`);
      setPayoutUsd("");
      await Promise.all([loadPayouts(), loadEarnings()]);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not request payout");
    } finally {
      setBusy(null);
    }
  }

  const actionBtn = "rounded-xl bg-orange-600 px-4 py-2 font-medium text-white hover:bg-orange-700 disabled:opacity-50";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Rider Dashboard</h1>
        <button
          onClick={() => toggleOnline(!online)}
          disabled={busy === "online" || (online && !!activeOrder)}
          className={online ? "rounded-xl bg-gray-900 px-4 py-2 text-white disabled:opacity-50" : actionBtn}
        >
          {busy === "online" ? "Changing..." : online ? "Go Offline" : "Go Online"}
        </button>
      </div>

      {message && <p role="status" className="mb-6 rounded-lg bg-orange-50 px-4 py-2 text-sm text-gray-800">{message}</p>}

      <div className="mb-8 grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-gray-200">
          <p className="text-sm text-gray-600">Total earnings</p>
          <p className="mt-1 text-3xl font-bold">{money(earnings?.total_usd ?? 0)}</p>
          <p className="text-sm text-gray-500">{ssp(earnings?.total_ssp ?? 0)}</p>
        </div>
        <div className="rounded-2xl bg-white p-6 ring-1 ring-gray-200">
          <p className="text-sm text-gray-600">This week</p>
          <p className="mt-1 text-3xl font-bold">{money(earnings?.week_usd ?? 0)}</p>
          <p className="text-sm text-gray-500">{ssp(earnings?.week_ssp ?? 0)}</p>
        </div>
        <div className="rounded-2xl bg-white p-6 ring-1 ring-gray-200">
          <p className="text-sm text-gray-600">Status</p>
          <p className="mt-1 text-3xl font-bold">{online ? "Online" : "Offline"}</p>
        </div>
      </div>

      {activeOrder && (
        <section className="mb-8 rounded-2xl bg-orange-50 p-6 ring-1 ring-orange-200">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Active delivery</h2>
              <p className="text-sm text-gray-700">Pick up from {activeOrder.restaurant_name}</p>
              <p className="text-sm text-gray-700">Deliver to {activeOrder.customer_name}: {activeOrder.delivery_address}</p>
              <p className="mt-2 text-sm">
                {activeOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
              </p>
              <p className="mt-2 text-sm font-semibold">
                Collect in cash: {money(activeOrder.total_usd)} · {ssp(activeOrder.total_ssp)}
              </p>
              <p className="text-sm text-green-700">
                Your earnings: {money(activeOrder.rider_earnings_usd)} · {ssp(activeOrder.rider_earnings_ssp)}
              </p>
            </div>
            <button onClick={() => markDelivered(activeOrder.id)} disabled={busy === "deliver"} className="rounded-xl bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700 disabled:opacity-50">
              {busy === "deliver" ? "Saving..." : "Mark delivered & cash collected"}
            </button>
          </div>
          <div className="mt-4">
            <MapView
              center={location ?? { lat: activeOrder.delivery_lat, lng: activeOrder.delivery_lng }}
              zoom={14}
              markers={[
                { lat: activeOrder.pickup_lat, lng: activeOrder.pickup_lng, kind: "restaurant", label: activeOrder.restaurant_name },
                { lat: activeOrder.delivery_lat, lng: activeOrder.delivery_lng, kind: "destination", label: "Customer" },
                ...(location ? [{ ...location, kind: "rider" as const, label: "You" }] : []),
              ]}
              follow={!!location}
              className="h-56 w-full rounded-xl ring-1 ring-orange-200"
            />
          </div>
        </section>
      )}

      {online && !activeOrder && (
        <section className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">Ready for pickup</h2>
            <span className="text-sm text-gray-500">Updates every 15s</span>
          </div>
          <ul className="space-y-3">
            {readyOrders.length === 0 && <p className="text-gray-500">No orders ready nearby.</p>}
            {readyOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between rounded-xl bg-white p-4 ring-1 ring-gray-200">
                <div>
                  <p className="font-medium">{o.restaurant_name} → {o.delivery_address}</p>
                  <p className="text-sm text-gray-600">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                  <p className="text-sm font-medium text-orange-600">
                    You earn {money(o.rider_earnings_usd)} · {ssp(o.rider_earnings_ssp)}
                  </p>
                </div>
                <button onClick={() => claim(o.id)} className={actionBtn} disabled={busy === `claim-${o.id}`}>
                  {busy === `claim-${o.id}` ? "Taking..." : "Take order"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-8 rounded-2xl bg-white p-6 ring-1 ring-gray-200">
        <h3 className="mb-1 text-lg font-bold">Payout</h3>
        <p className="mb-3 text-sm text-gray-500">
          Request a payout of your USD wallet balance{walletUsd !== null ? ` (${money(walletUsd)} available)` : ""}. An admin settles it.
        </p>
        <div className="flex gap-3">
          <input
            type="number"
            min="1"
            step="0.01"
            value={payoutUsd}
            onChange={(e) => setPayoutUsd(e.target.value)}
            placeholder="Amount (USD)"
            className="w-48 rounded-xl border border-gray-300 px-4 py-3 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
          />
          <button
            onClick={requestPayout}
            disabled={busy === "payout"}
            className="rounded-xl bg-gray-900 px-6 py-3 font-medium text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {busy === "payout" ? "Requesting..." : "Request payout"}
          </button>
        </div>
        {payouts.length > 0 && (
          <ul className="mt-4 space-y-2 text-sm">
            {payouts.slice(0, 5).map((p) => (
              <li key={p.id} className="flex justify-between text-gray-600">
                <span>{new Date(p.created_at).toLocaleDateString()} · {money(p.amount_usd)}</span>
                <span className="capitalize">{p.status === "completed" ? "settled" : p.status === "failed" ? "rejected" : p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <section>
        <h2 className="mb-4 text-xl font-bold">Completed deliveries</h2>
        <ul className="space-y-3">
          {history.length === 0 && <p className="text-gray-500">No completed deliveries yet.</p>}
          {history.map((o) => (
            <li key={o.id} className="flex items-center justify-between rounded-xl bg-white p-4 ring-1 ring-gray-200">
              <div>
                <p className="font-medium">{o.restaurant_name} → {o.delivery_address}</p>
                <p className="text-sm text-gray-600">{ORDER_STATUS_LABEL[o.status] ?? o.status} · {new Date(o.created_at).toLocaleString()}</p>
              </div>
              <p className="text-sm text-gray-500">
                {money(o.rider_earnings_usd)} · {ssp(o.rider_earnings_ssp)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function RiderPage() {
  const { token } = useAuth();
  return (
    <RequireRole roles={["rider"]}>
      {() => (
        <Suspense fallback={<p className="p-8">Loading...</p>}>
          <RiderDashboard token={token!} />
        </Suspense>
      )}
    </RequireRole>
  );
}
