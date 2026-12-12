"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, money, ssp } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, INPUT, Section, Spinner, StatusPill, Stat, errorText } from "@/components/app/ui";

type Earnings = { total_usd: number; total_ssp: number; week_usd: number; week_ssp: number };
type Payout = { id: string; amount_usd: number; status: string; created_at: string };
type Delivered = { id: string; restaurant_name: string; delivery_address: string; rider_earnings_usd: number; created_at: string };

const PAYOUT_LABEL: Record<string, string> = { completed: "settled", failed: "rejected", pending: "pending" };

export function EarningsTab({ token, toast }: { token: string; toast: ToastFn }) {
  const [earnings, setEarnings] = useState<Earnings | null>(null);
  const [walletUsd, setWalletUsd] = useState<number | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [history, setHistory] = useState<Delivered[]>([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [e, w, p, h] = await Promise.allSettled([
      api<Earnings>("/api/rider/earnings", { token }),
      api<{ usd_balance: number }>("/api/wallet", { token }),
      api<{ payouts: Payout[] }>("/api/rider/payouts", { token }),
      api<{ orders: Delivered[] }>("/api/orders?status=delivered&limit=20", { token }),
    ]);
    if (e.status === "fulfilled") setEarnings(e.value);
    if (w.status === "fulfilled") setWalletUsd(w.value.usd_balance);
    if (p.status === "fulfilled") setPayouts(p.value.payouts);
    if (h.status === "fulfilled") setHistory(h.value.orders);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function requestPayout(e: FormEvent) {
    e.preventDefault();
    const usd = Number(amount);
    if (!(usd >= 1)) return toast("Enter an amount of at least $1", "error");
    if (walletUsd !== null && usd > walletUsd) return toast(`The most you can request is ${money(walletUsd)}`, "error");
    setBusy(true);
    try {
      await api("/api/rider/payout", { token, body: { usd } });
      setAmount("");
      toast(`Payout of ${money(usd)} requested. An admin will settle it.`);
      await load();
    } catch (err) {
      toast(errorText(err), "error");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading earnings" />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total earned" value={money(earnings?.total_usd ?? 0)} tone="good" />
        <Stat label="This week" value={money(earnings?.week_usd ?? 0)} />
        <Stat label="Wallet" value={walletUsd === null ? "—" : money(walletUsd)} tone="accent" />
        <Stat label="Total (SSP)" value={ssp(earnings?.total_ssp ?? 0)} />
      </div>

      <Section title="Request a payout">
        <Card className="space-y-3">
          <p className="text-sm text-white/60">
            Withdraw from your wallet{walletUsd !== null ? `, ${money(walletUsd)} available` : ""}. Minimum $1.
          </p>
          <form onSubmit={requestPayout} className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-white/50">$</span>
              <input
                inputMode="decimal"
                aria-label="Amount in USD"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={`${INPUT} pl-7`}
              />
            </div>
            <button type="submit" disabled={busy} className={BTN.dark}>
              {busy ? "Requesting…" : "Request"}
            </button>
          </form>
        </Card>
      </Section>

      <Section title="Payouts">
        {payouts.length === 0 ? (
          <Card>
            <p className="text-sm text-white/50">No payout requests yet.</p>
          </Card>
        ) : (
          <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/10">
            {payouts.slice(0, 8).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-white">{money(p.amount_usd)}</p>
                  <p className="text-xs text-white/50">{new Date(p.created_at).toLocaleDateString()}</p>
                </div>
                <StatusPill status={p.status} label={PAYOUT_LABEL[p.status] ?? p.status} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Completed deliveries">
        {history.length === 0 ? (
          <Empty icon="bike" title="No completed deliveries yet" text="Deliveries you finish will be listed here." />
        ) : (
          <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/10">
            {history.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{o.restaurant_name}</p>
                  <p className="truncate text-xs text-white/50">
                    {o.delivery_address} · {new Date(o.created_at).toLocaleDateString()}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-bold text-green-400">{money(o.rider_earnings_usd)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
