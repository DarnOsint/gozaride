"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAuth, type User } from "@/context/AuthContext";
import { api, money, ssp } from "@/lib/client";
import { appUrl } from "@/lib/appUrl";
import { Icon } from "@/components/ui/Icon";
import type { ToastFn } from "./Toast";
import { BTN, INPUT, Card, Row, Section, Stat, errorText, initials } from "./ui";
import { ChangePasswordSheet, EditProfileSheet } from "./AccountSheets";

type Wallet = { usd_balance: number; ssp_balance: number };
type Tx = { id: string; type: string; status: string; amount_usd: number; amount_ssp: number; created_at: string };
type LoyaltyEvent = { id: string; points: number; reason: string; created_at: string };
type Loyalty = {
  points: number;
  value_usd: number;
  referral_code: string | null;
  referrals: number;
  events: LoyaltyEvent[];
};

const TX_LABEL: Record<string, string> = {
  credit: "Delivery earnings",
  payout: "Payout",
  conversion: "Currency conversion",
  redeem: "Rewards redemption",
  bonus: "Bonus",
  order_payment: "Order payment",
  refund: "Refund",
};

const REASON_LABEL: Record<string, string> = {
  order: "Order delivered",
  delivery: "Delivery completed",
  referral: "Referral reward",
  referral_welcome: "Welcome bonus",
  redeemed: "Redeemed for wallet credit",
};

export function ProfileTab({
  token,
  user: initialUser,
  toast,
  extra,
}: {
  token: string;
  user: User;
  toast: ToastFn;
  extra?: ReactNode;
}) {
  const { signOut, user: sessionUser } = useAuth();
  // The session copy reflects profile edits made in this tab.
  const user = sessionUser ?? initialUser;
  const [sheet, setSheet] = useState<"edit" | "password" | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [rate, setRate] = useState<number | null>(null);
  const [loyalty, setLoyalty] = useState<Loyalty | null>(null);
  const [walletLoaded, setWalletLoaded] = useState(false);
  const [txLoaded, setTxLoaded] = useState(false);
  const [loyaltyLoaded, setLoyaltyLoaded] = useState(false);
  const [convertUsd, setConvertUsd] = useState("");
  const [redeemPoints, setRedeemPoints] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // Each section renders as soon as its own data arrives.
  const load = useCallback(() => {
    api<Wallet>("/api/wallet", { token })
      .then(setWallet)
      .catch(() => setWallet(null))
      .finally(() => setWalletLoaded(true));
    api<{ transactions: Tx[] }>("/api/wallet/transactions?limit=10", { token })
      .then((d) => setTxs(d.transactions))
      .catch(() => setTxs([]))
      .finally(() => setTxLoaded(true));
    api<{ ssp_per_usd: number }>("/api/rates", {})
      .then((r) => setRate(r.ssp_per_usd))
      .catch(() => setRate(null));
    api<Loyalty>("/api/loyalty", { token })
      .then(setLoyalty)
      .catch(() => setLoyalty(null))
      .finally(() => setLoyaltyLoaded(true));
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function convert(e: FormEvent) {
    e.preventDefault();
    const usd = Number(convertUsd);
    if (!(usd > 0)) return toast("Enter an amount greater than zero", "error");
    if (wallet && usd > wallet.usd_balance) return toast(`You only have ${money(wallet.usd_balance)} in USD`, "error");
    setBusy("convert");
    try {
      await api("/api/wallet/convert", { token, body: { usd } });
      setConvertUsd("");
      toast(`Converted ${money(usd)} to SSP`);
      await load();
    } catch (err) {
      toast(errorText(err), "error");
    } finally {
      setBusy(null);
    }
  }

  async function redeem() {
    const points = Number(redeemPoints);
    if (!Number.isInteger(points) || points < 100) return toast("Enter at least 100 points", "error");
    setBusy("redeem");
    try {
      const res = await api<{ usd: number }>("/api/loyalty/redeem", { token, body: { points } });
      setRedeemPoints("");
      toast(`Redeemed ${points} points for ${money(res.usd)} credit`);
      await load();
    } catch (err) {
      toast(errorText(err), "error");
    } finally {
      setBusy(null);
    }
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied`);
    } catch {
      toast("Could not copy. Select the text and copy it manually.", "error");
    }
  }

  const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);
  const code = loyalty?.referral_code ?? null;

  return (
    <div className="space-y-6">
      <Card className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-lg font-bold text-orange-400">
          {initials(user.full_name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold text-white">{user.full_name}</p>
          <p className="truncate text-sm text-white/50">{user.email ?? user.phone ?? "No contact set"}</p>
          <span className="mt-1.5 inline-flex rounded-full bg-white/[0.07] px-2.5 py-0.5 text-xs font-semibold text-white/75">
            {roleLabel}
          </span>
        </div>
        <button type="button" onClick={() => setSheet("edit")} className={BTN.small + " shrink-0 self-start bg-white/[0.07] text-white hover:bg-white/15"}>
          Edit
        </button>
      </Card>

      {extra}

      <Section title="Wallet">
        <Card className="space-y-4">
          {!walletLoaded ? (
            <p className="text-sm text-white/50">Loading…</p>
          ) : wallet ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="USD balance" value={money(wallet.usd_balance)} tone="good" />
                <Stat label="SSP balance" value={ssp(wallet.ssp_balance)} />
              </div>
              {wallet.usd_balance > 0 && rate !== null && (
                <form onSubmit={convert} className="space-y-2">
                  <label htmlFor="convert" className="text-sm font-medium text-white/75">
                    Convert USD to SSP
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-white/50">$</span>
                      <input
                        id="convert"
                        inputMode="decimal"
                        value={convertUsd}
                        onChange={(e) => setConvertUsd(e.target.value)}
                        placeholder="0.00"
                        className={`${INPUT} pl-7`}
                      />
                    </div>
                    <button type="submit" disabled={busy === "convert"} className={BTN.primary}>
                      {busy === "convert" ? "…" : "Convert"}
                    </button>
                  </div>
                  {Number(convertUsd) > 0 && <p className="text-xs text-white/50">≈ {ssp(Number(convertUsd) * rate)}</p>}
                </form>
              )}
              <p className="text-xs text-white/50">
                Delivery earnings and refunds land here.
                {user.role === "rider" && " Request a payout from the Earnings tab."}
              </p>
            </>
          ) : (
            <p className="text-sm text-white/50">Wallet unavailable right now.</p>
          )}
        </Card>
      </Section>

      <Section title="Rewards & referrals">
        <Card className="space-y-4">
          {!loyaltyLoaded ? (
            <p className="text-sm text-white/50">Loading…</p>
          ) : loyalty ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Points" value={loyalty.points.toLocaleString("en-US")} tone="accent" />
                <Stat label="Worth" value={money(loyalty.value_usd)} />
                <Stat label="Referred" value={String(loyalty.referrals)} />
              </div>

              <div className="space-y-2">
                <label htmlFor="redeem" className="text-sm font-medium text-white/75">
                  Redeem points
                </label>
                <div className="flex gap-2">
                  <input
                    id="redeem"
                    inputMode="numeric"
                    value={redeemPoints}
                    onChange={(e) => setRedeemPoints(e.target.value.replace(/\D/g, ""))}
                    placeholder="Min 100"
                    className={INPUT}
                  />
                  <button
                    type="button"
                    onClick={redeem}
                    disabled={busy === "redeem" || loyalty.points < 100}
                    className={BTN.dark}
                  >
                    Redeem
                  </button>
                </div>
                <p className="text-xs text-white/50">100 points = $1 of wallet credit.</p>
              </div>

              {code && (
                <div className="space-y-3 rounded-xl bg-white/[0.04] p-3.5">
                  <p className="text-sm font-medium text-white/75">Your referral code</p>
                  <div className="flex items-center justify-between gap-2">
                    <code className="rounded-lg bg-neutral-900 px-3 py-1.5 font-mono text-base font-bold tracking-widest text-white ring-1 ring-white/10">
                      {code}
                    </code>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => copy(code, "Referral code")} className={BTN.secondary + " !px-3 !py-2 text-xs"}>
                        Copy code
                      </button>
                      <button
                        type="button"
                        onClick={() => copy(`${appUrl()}/signup?ref=${code}`, "Invite link")}
                        className={BTN.primary + " !px-3 !py-2 text-xs"}
                      >
                        Invite link
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-white/50">
                    When a friend signs up with your code you both get bonus points, and you earn a cash reward.
                  </p>
                </div>
              )}

              {loyalty.events.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium text-white/75">Points history</p>
                  <ul className="divide-y divide-white/5">
                    {loyalty.events.slice(0, 5).map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between py-2.5 text-sm">
                        <span className="text-white/75">
                          {REASON_LABEL[ev.reason] ?? ev.reason}
                          <span className="block text-xs text-white/35">{new Date(ev.created_at).toLocaleDateString()}</span>
                        </span>
                        <span className={`font-bold ${ev.points >= 0 ? "text-green-400" : "text-red-400"}`}>
                          {ev.points >= 0 ? "+" : ""}
                          {ev.points}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-white/50">Rewards unavailable right now.</p>
          )}
        </Card>
      </Section>

      <Section title="Recent transactions">
        {txs.length === 0 ? (
          <Card>
            <p className="text-sm text-white/50">{txLoaded ? "No transactions yet." : "Loading…"}</p>
          </Card>
        ) : (
          <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/10">
            {txs.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{TX_LABEL[tx.type] ?? tx.type}</p>
                  <p className="text-xs text-white/50">
                    {new Date(tx.created_at).toLocaleDateString()} · {tx.status}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold text-white">{money(tx.amount_usd)}</p>
                  <p className="text-xs text-white/50">{ssp(tx.amount_ssp)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Account">
        <Card className="space-y-3">
          <Row label="Email" value={user.email ?? "Not set"} />
          <Row label="Phone" value={user.phone ?? "Not set"} />
          <Row label="Preferred currency" value={user.default_currency.toUpperCase()} />
          <div className="grid grid-cols-2 gap-2 border-t border-white/5 pt-3">
            <button type="button" onClick={() => setSheet("edit")} className={BTN.secondary + " !py-2.5"}>
              <Icon name="user" className="h-4 w-4" />
              Edit profile
            </button>
            <button type="button" onClick={() => setSheet("password")} className={BTN.secondary + " !py-2.5"}>
              <Icon name="lock" className="h-4 w-4" />
              Password
            </button>
          </div>
        </Card>
      </Section>

      {sheet === "edit" && <EditProfileSheet token={token} user={user} toast={toast} onClose={() => setSheet(null)} />}
      {sheet === "password" && <ChangePasswordSheet token={token} toast={toast} onClose={() => setSheet(null)} />}

      <button type="button" onClick={() => signOut()} className={`${BTN.danger} w-full`}>
        <Icon name="logout" className="h-4 w-4" />
        Sign out
      </button>
    </div>
  );
}
