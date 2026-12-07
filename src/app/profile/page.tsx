"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/context/AuthContext";
import { api, money, ssp } from "@/lib/client";

type WalletTx = {
  id: string;
  type: string;
  amount_usd: number;
  amount_ssp: number;
  status: string;
  created_at: string;
};

const TX_LABEL: Record<string, string> = {
  credit: "Delivery earnings",
  payout: "Payout",
  conversion: "Currency conversion",
  redeem: "Rewards redemption",
};

const STATUS_TONE: Record<string, string> = {
  completed: "bg-green-50 text-green-700",
  pending: "bg-yellow-50 text-yellow-800",
  failed: "bg-red-50 text-red-700",
  rejected: "bg-red-50 text-red-700",
};

function ProfileDashboard({ token }: { token: string }) {
  const { user } = useAuth();
  const [wallet, setWallet] = useState<{ ssp: number; usd: number } | null>(null);
  const [transactions, setTransactions] = useState<WalletTx[]>([]);
  const [rate, setRate] = useState<{ ssp_per_usd: number } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [convertUsd, setConvertUsd] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ ssp_balance: number; usd_balance: number }>("/api/wallet", { token }).catch(() => null),
      api<{ transactions: WalletTx[] }>("/api/wallet/transactions?limit=20", { token }).then((d) => d.transactions).catch(() => []),
      api<{ ssp_per_usd: number }>("/api/rates", {}).catch(() => null),
    ])
      .then(([w, t, r]) => {
        setWallet(w ? { ssp: w.ssp_balance, usd: w.usd_balance } : null);
        setTransactions(t);
        setRate(r);
      })
      .finally(() => setLoaded(true));
  }, [token]);

  async function convert(e: FormEvent) {
    e.preventDefault();
    const amount = Number(convertUsd);
    if (!amount || amount <= 0) {
      setError("Enter a USD amount greater than zero.");
      return;
    }
    if (wallet && amount > wallet.usd) {
      setError(`You only have ${money(wallet.usd)} in your USD balance.`);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api("/api/wallet/convert", { token, body: { usd: amount } });
      const [w, t] = await Promise.all([
        api<{ ssp_balance: number; usd_balance: number }>("/api/wallet", { token }),
        api<{ transactions: WalletTx[] }>("/api/wallet/transactions?limit=20", { token }),
      ]);
      setWallet({ ssp: w.ssp_balance, usd: w.usd_balance });
      setTransactions(t.transactions);
      setConvertUsd("");
      setNotice(`Converted ${money(amount)} to SSP.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not convert");
    } finally {
      setBusy(false);
    }
  }

  const preview = rate && Number(convertUsd) > 0 ? Math.round(Number(convertUsd) * rate.ssp_per_usd) : null;

  const actions = [
    { role: "customer" as const, label: "Order food", href: "/customer" },
    { role: "rider" as const, label: "Rider dashboard", href: "/rider" },
    { role: "restaurant" as const, label: "Restaurant dashboard", href: "/restaurant" },
    { role: "admin" as const, label: "Admin panel", href: "/admin" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold">Profile</h1>
        <p className="mt-1 text-sm text-gray-600">
          Signed in as {user?.full_name} · <span className="capitalize">{user?.role}</span>
        </p>
      </header>

      {notice && <p role="status" className="rounded-lg bg-green-50 px-4 py-2 text-sm text-green-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl bg-white p-6 ring-1 ring-gray-200">
        <h2 className="text-lg font-bold">Account</h2>
        <dl className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <dt className="text-sm text-gray-500">Name</dt>
            <dd className="font-medium">{user?.full_name}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Email</dt>
            <dd className="font-medium">{user?.email ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Phone</dt>
            <dd className="font-medium">{user?.phone ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Role</dt>
            <dd className="font-medium capitalize">{user?.role}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Preferred currency</dt>
            <dd className="font-medium">{user?.default_currency?.toUpperCase() ?? "Not set"}</dd>
          </div>
        </dl>
      </section>

      {!loaded && <div className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-gray-200" aria-hidden />}

      {loaded && wallet && (
        <section className="rounded-2xl bg-white p-6 ring-1 ring-gray-200">
          <h2 className="text-lg font-bold">Wallet</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-sm text-gray-500">USD balance</p>
              <p className="text-2xl font-bold">{money(wallet.usd)}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-sm text-gray-500">SSP balance</p>
              <p className="text-2xl font-bold">{ssp(wallet.ssp)}</p>
            </div>
          </div>
          {wallet.usd > 0 && (
            <form onSubmit={convert} className="mt-4 flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Convert USD to SSP</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={wallet.usd}
                  value={convertUsd}
                  onChange={(e) => setConvertUsd(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-44 rounded-xl border border-gray-300 px-3 py-2 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-orange-600 px-5 py-2.5 font-medium text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {busy ? "Converting…" : "Convert"}
              </button>
              {preview !== null && <span className="pb-3 text-sm text-gray-500">≈ {ssp(preview)}</span>}
            </form>
          )}
          <p className="mt-4 text-sm text-gray-500">
            Cash from deliveries is recorded here when riders complete an order.
            {user?.role === "rider" && (
              <>
                {" "}
                <Link href="/rider" className="font-medium text-orange-600 hover:underline">Request a payout →</Link>
              </>
            )}
          </p>
        </section>
      )}

      {loaded && !wallet && (
        <p className="rounded-2xl bg-white p-6 text-sm text-gray-500 ring-1 ring-gray-200">Wallet unavailable right now.</p>
      )}

      <section className="rounded-2xl bg-white p-6 ring-1 ring-gray-200">
        <h2 className="text-lg font-bold">Rewards</h2>
        <Link href="/rewards" className="mt-3 block rounded-xl bg-gray-50 p-4 transition hover:ring-1 hover:ring-orange-300">
          <p className="font-medium">Loyalty points &amp; referrals</p>
          <p className="mt-1 text-sm text-gray-500">
            Earn points on every order, redeem for wallet credit, and invite friends.
          </p>
        </Link>
      </section>

      <section>
        <h2 className="text-lg font-bold">Quick links</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {actions.map((a) => (
            <Link
              key={a.role}
              href={a.href}
              className="rounded-xl bg-white p-4 ring-1 ring-gray-200 transition hover:ring-orange-300"
            >
              <p className="font-medium">{a.label}</p>
              <p className="mt-1 text-sm text-gray-500">Open the {a.label.toLowerCase()} page</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">Recent transactions</h2>
        <ul className="mt-3 space-y-2">
          {loaded && transactions.length === 0 && (
            <li className="rounded-xl bg-white p-4 text-sm text-gray-500 ring-1 ring-gray-200">No transactions yet.</li>
          )}
          {transactions.map((tx) => (
            <li key={tx.id} className="flex items-center justify-between gap-3 rounded-xl bg-white p-4 ring-1 ring-gray-200">
              <div>
                <p className="font-medium">{TX_LABEL[tx.type] ?? tx.type}</p>
                <p className="text-sm text-gray-500">{money(tx.amount_usd)} · {ssp(tx.amount_ssp)}</p>
                <p className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleString()}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_TONE[tx.status] ?? "bg-gray-100 text-gray-600"}`}>
                {tx.status}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function ProfilePage() {
  const { token } = useAuth();
  return (
    <RequireRole roles={["customer", "rider", "restaurant", "admin"]}>
      {() => <ProfileDashboard token={token!} />}
    </RequireRole>
  );
}
