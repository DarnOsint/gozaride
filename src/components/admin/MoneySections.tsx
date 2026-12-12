"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, money, ssp } from "@/lib/client";
import { deliveryFeeUsd } from "@/lib/orderTransitions";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Empty, ErrorNote, INPUT, Segments, Spinner, StatusPill, errorText } from "@/components/app/ui";
import { Icon } from "@/components/ui/Icon";
import { KPI, ROW, TABLE, TD, TH, TableCard, fmtDate } from "./ui";

/* ------------------------------------------------------------------ payouts */

type Payout = {
  id: string;
  user_id: string;
  rider_name: string;
  rider_email: string | null;
  rider_phone: string | null;
  wallet_usd: number;
  amount_usd: number;
  status: string;
  description: string | null;
  created_at: string;
};

const PAYOUT_LABEL: Record<string, string> = { pending: "Pending", completed: "Settled", failed: "Rejected" };

export function PayoutsSection({ token, toast, onChanged }: { token: string; toast: ToastFn; onChanged: () => void }) {
  const [status, setStatus] = useState<"pending" | "completed" | "failed" | "all">("pending");
  const [items, setItems] = useState<Payout[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState<{ id: string; action: "settle" | "reject" } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ payouts: Payout[] }>(`/api/admin/payouts?status=${status}&limit=100`, { token });
      setItems(d.payouts);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token, status]);
  useEffect(() => {
    setItems(null);
    load();
  }, [load]);

  async function submit() {
    if (!acting) return;
    if (acting.action === "reject" && note.trim().length < 3) return toast("Tell the rider why it was rejected", "error");
    setBusy(true);
    try {
      await api(`/api/admin/payouts/${acting.id}`, { token, body: { action: acting.action, note: note.trim() || undefined } });
      toast(acting.action === "settle" ? "Payout settled. The rider was notified." : "Payout rejected. The money is back in their wallet.");
      setActing(null);
      setNote("");
      await load();
      onChanged();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  const pendingTotal = items?.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount_usd, 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segments
          label="Payout status"
          value={status}
          onChange={setStatus}
          options={[
            { id: "pending", label: "To settle", count: status === "pending" ? items?.length : undefined },
            { id: "completed", label: "Settled" },
            { id: "failed", label: "Rejected" },
            { id: "all", label: "All" },
          ]}
        />
        {status === "pending" && pendingTotal > 0 && (
          <p className="text-sm text-white/60">
            <span className="font-semibold text-white">{money(pendingTotal)}</span> waiting to be paid out
          </p>
        )}
      </div>

      {error && !items ? (
        <ErrorNote message={error} />
      ) : !items ? (
        <Spinner label="Loading payouts" />
      ) : items.length === 0 ? (
        <Empty icon="wallet" title={status === "pending" ? "No payouts to settle" : "Nothing here yet"} text="Riders request payouts from their Earnings tab." />
      ) : (
        <TableCard>
          <table className={TABLE}>
            <thead>
              <tr>
                <th className={TH}>Rider</th>
                <th className={`${TH} text-right`}>Amount</th>
                <th className={TH}>Requested</th>
                <th className={TH}>Status</th>
                <th className={`${TH} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} className={ROW}>
                  <td className={TD}>
                    <span className="block font-medium text-white">{p.rider_name}</span>
                    <span className="text-xs text-white/45">{p.rider_phone ?? p.rider_email ?? ""}</span>
                  </td>
                  <td className={`${TD} text-right`}>
                    <span className="block font-display text-lg font-bold text-white">{money(p.amount_usd)}</span>
                    <span className="text-xs text-white/40">wallet now {money(p.wallet_usd)}</span>
                  </td>
                  <td className={`${TD} text-white/60`}>{fmtDate(p.created_at)}</td>
                  <td className={TD}>
                    <StatusPill status={p.status === "completed" ? "settled" : p.status === "failed" ? "rejected" : "pending"} label={PAYOUT_LABEL[p.status]} />
                    {p.status !== "pending" && p.description && <span className="mt-1 block max-w-[16rem] truncate text-xs text-white/40">{p.description}</span>}
                  </td>
                  <td className={`${TD} text-right`}>
                    {p.status === "pending" &&
                      (acting?.id === p.id ? (
                        <div className="ml-auto flex max-w-xs flex-col gap-2">
                          <input
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            maxLength={300}
                            placeholder={acting.action === "settle" ? "Reference, e.g. mobile money transaction ID" : "Reason for the rider"}
                            aria-label="Note"
                            className={`${INPUT} !py-2 text-sm`}
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setActing(null)} className={BTN.small + " text-white/70 hover:bg-white/10"}>Back</button>
                            <button
                              type="button"
                              onClick={submit}
                              disabled={busy}
                              className={BTN.small + (acting.action === "settle" ? " bg-green-600 text-white hover:bg-green-500" : " bg-red-600 text-white hover:bg-red-500")}
                            >
                              {busy ? "Saving…" : acting.action === "settle" ? "Confirm paid" : "Reject"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => { setNote(""); setActing({ id: p.id, action: "reject" }); }} className={BTN.small + " text-red-300 hover:bg-red-500/10"}>
                            Reject
                          </button>
                          <button type="button" onClick={() => { setNote(""); setActing({ id: p.id, action: "settle" }); }} className={BTN.small + " bg-green-600 text-white hover:bg-green-500"}>
                            Mark paid
                          </button>
                        </div>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ pricing */

type RateRow = { id: number; ssp_per_usd: number; set_at: string; note: string | null; set_by: string | null };

export function PricingSection({ token, toast, onChanged }: { token: string; toast: ToastFn; onChanged: () => void }) {
  const [current, setCurrent] = useState<{ ssp_per_usd: number; set_at: string } | null>(null);
  const [history, setHistory] = useState<RateRow[]>([]);
  const [commission, setCommission] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [rateInput, setRateInput] = useState("");
  const [rateNote, setRateNote] = useState("");
  const [commissionInput, setCommissionInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [r, s] = await Promise.allSettled([
      api<{ current: { ssp_per_usd: number; set_at: string }; history: RateRow[] }>("/api/admin/rates", { token }),
      api<{ commission_rate: number }>("/api/admin/settings", { token }),
    ]);
    if (r.status === "fulfilled") {
      setCurrent(r.value.current);
      setHistory(r.value.history);
    } else if (r.reason instanceof ApiError && r.reason.status === 404) {
      setCurrent(null);
      setHistory([]);
    }
    if (s.status === "fulfilled") setCommission(s.value.commission_rate);
    setLoaded(true);
  }, [token]);
  useEffect(() => {
    load();
  }, [load]);

  async function saveRate(e: FormEvent) {
    e.preventDefault();
    const value = Number(rateInput);
    if (!(value >= 1 && value <= 1_000_000)) return toast("Enter how many SSP one US dollar buys, e.g. 1500", "error");
    setBusy("rate");
    try {
      await api("/api/admin/rates", { token, body: { ssp_per_usd: value, note: rateNote.trim() || undefined } });
      toast(`Rate set: $1 = ${ssp(value)}. New orders use it from now on.`);
      setRateInput("");
      setRateNote("");
      await load();
      onChanged();
    } catch (err) {
      toast(errorText(err), "error");
    } finally {
      setBusy(null);
    }
  }

  async function saveCommission(e: FormEvent) {
    e.preventDefault();
    const pct = Number(commissionInput);
    if (!(pct >= 0 && pct <= 90)) return toast("Commission must be between 0% and 90%", "error");
    setBusy("commission");
    try {
      await api("/api/admin/settings", { token, body: { commission_rate: pct / 100 } });
      toast(`Commission set to ${pct}% for new orders`);
      setCommissionInput("");
      await load();
    } catch (err) {
      toast(errorText(err), "error");
    } finally {
      setBusy(null);
    }
  }

  if (!loaded) return <Spinner label="Loading pricing" />;

  const previewRate = Number(rateInput) || current?.ssp_per_usd || 0;
  const previewPct = commissionInput !== "" ? Number(commissionInput) / 100 : commission ?? 0;
  const exampleFee = deliveryFeeUsd(3);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="space-y-4 rounded-2xl bg-white/[0.04] p-6 ring-1 ring-white/10">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">Exchange rate</h2>
            <p className="mt-1 text-sm text-white/50">Prices are set in US dollars and shown in South Sudanese pounds at this rate. Each order locks the rate it was placed at.</p>
          </div>
          <Icon name="cash" className="h-7 w-7 shrink-0 text-amber-300" />
        </div>
        {current ? (
          <KPI label="Current rate" value={`${ssp(current.ssp_per_usd)}`} hint={`per $1 · set ${fmtDate(current.set_at)}`} tone="accent" />
        ) : (
          <ErrorNote message="No exchange rate is set. Customers cannot order and restaurants cannot price their menus until you set one." />
        )}
        <form onSubmit={saveRate} className="space-y-3">
          <label htmlFor="rate" className="block text-sm font-medium text-white/75">New rate (SSP per $1)</label>
          <div className="flex gap-2">
            <input id="rate" inputMode="decimal" value={rateInput} onChange={(e) => setRateInput(e.target.value)} placeholder="e.g. 1500" className={INPUT} />
            <button type="submit" disabled={busy === "rate"} className={`${BTN.primary} shrink-0`}>
              {busy === "rate" ? "Saving…" : "Set rate"}
            </button>
          </div>
          <input value={rateNote} onChange={(e) => setRateNote(e.target.value)} maxLength={300} placeholder="Note (optional), e.g. Central bank rate today" aria-label="Rate note" className={INPUT} />
          {previewRate > 0 && (
            <p className="text-xs text-white/50">
              A $6.00 dish shows as {ssp(6 * previewRate)}; a 3 km delivery ({money(exampleFee)}) as {ssp(exampleFee * previewRate)}.
            </p>
          )}
        </form>
        {history.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">History</h3>
            <ul className="max-h-64 divide-y divide-white/5 overflow-y-auto rounded-xl bg-white/[0.03] ring-1 ring-white/10">
              {history.map((h, i) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="text-white">{ssp(h.ssp_per_usd)} {i === 0 && <span className="ml-1 rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-orange-300">current</span>}</p>
                    <p className="truncate text-xs text-white/40">{[h.set_by, h.note].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className="shrink-0 text-xs text-white/45">{fmtDate(h.set_at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl bg-white/[0.04] p-6 ring-1 ring-white/10 xl:self-start">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">Commission</h2>
            <p className="mt-1 text-sm text-white/50">Gozaride&apos;s share of each delivery fee. Riders keep the rest plus tips. Food prices are not commissioned.</p>
          </div>
          <Icon name="chart" className="h-7 w-7 shrink-0 text-orange-400" />
        </div>
        <KPI label="Current commission" value={commission === null ? "—" : `${Math.round(commission * 1000) / 10}%`} hint="of the delivery fee" tone="accent" />
        <form onSubmit={saveCommission} className="space-y-3">
          <label htmlFor="commission" className="block text-sm font-medium text-white/75">New commission (%)</label>
          <div className="flex gap-2">
            <input id="commission" inputMode="decimal" value={commissionInput} onChange={(e) => setCommissionInput(e.target.value)} placeholder="e.g. 20" className={INPUT} />
            <button type="submit" disabled={busy === "commission"} className={`${BTN.primary} shrink-0`}>
              {busy === "commission" ? "Saving…" : "Save"}
            </button>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-4 text-sm ring-1 ring-white/10">
            <p className="text-white/50">Example: a 3 km delivery fee of {money(exampleFee)}</p>
            <div className="mt-2 flex justify-between"><span className="text-white/70">Gozaride keeps</span><span className="font-semibold text-orange-300">{money(exampleFee * previewPct)}</span></div>
            <div className="flex justify-between"><span className="text-white/70">Rider earns</span><span className="font-semibold text-green-300">{money(exampleFee * (1 - previewPct))}</span></div>
          </div>
          <p className="text-xs text-white/45">Changes apply to new orders only. Orders already placed keep the commission they were placed with.</p>
        </form>
        <div className="rounded-xl bg-white/[0.03] p-4 text-sm ring-1 ring-white/10">
          <p className="font-semibold text-white">Delivery fee formula</p>
          <p className="mt-1 text-white/60">$1.50 base + $0.40 per km, minimum $1.50, set in code.</p>
        </div>
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------- messages */

type Broadcast = { id: string; title: string; body: string; audience: string; sent_by: string | null; sent_at: string; recipients: number; read: number };

const AUDIENCE_LABEL: Record<string, string> = { all: "Everyone", customer: "Customers", rider: "Riders", restaurant: "Restaurants" };

export function MessagesSection({ token, toast, roleCounts }: { token: string; toast: ToastFn; roleCounts: Record<string, number> }) {
  const [audience, setAudience] = useState<"all" | "customer" | "rider" | "restaurant">("all");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Broadcast[] | null>(null);

  const load = useCallback(() => {
    api<{ broadcasts: Broadcast[] }>("/api/admin/broadcast", { token })
      .then((d) => setHistory(d.broadcasts))
      .catch(() => setHistory([]));
  }, [token]);
  useEffect(load, [load]);

  const reach = audience === "all" ? (roleCounts.customer ?? 0) + (roleCounts.rider ?? 0) + (roleCounts.restaurant ?? 0) : roleCounts[audience] ?? 0;

  async function send() {
    setBusy(true);
    try {
      const res = await api<{ sent: number }>("/api/admin/broadcast", { token, body: { audience, title: title.trim(), body: body.trim() } });
      toast(`Sent to ${res.sent.toLocaleString("en-US")} ${res.sent === 1 ? "person" : "people"}`);
      setTitle("");
      setBody("");
      setConfirming(false);
      load();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  }

  function review(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3 || body.trim().length < 3) return toast("Add a title and a message", "error");
    setConfirming(true);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-5">
      <section className="space-y-4 rounded-2xl bg-white/[0.04] p-6 ring-1 ring-white/10 xl:col-span-3">
        <div>
          <h2 className="font-display text-xl font-bold">New announcement</h2>
          <p className="mt-1 text-sm text-white/50">Appears in Alerts and as a phone notification for people who allowed them.</p>
        </div>
        <form onSubmit={review} className="space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-medium text-white/75">Send to</p>
            <Segments
              label="Audience"
              value={audience}
              onChange={(v) => { setAudience(v); setConfirming(false); }}
              options={[
                { id: "all", label: "Everyone" },
                { id: "customer", label: "Customers", count: roleCounts.customer },
                { id: "rider", label: "Riders", count: roleCounts.rider },
                { id: "restaurant", label: "Restaurants", count: roleCounts.restaurant },
              ]}
            />
          </div>
          <div>
            <label htmlFor="bc-title" className="mb-1.5 block text-sm font-medium text-white/75">Title</label>
            <input id="bc-title" value={title} maxLength={120} onChange={(e) => { setTitle(e.target.value); setConfirming(false); }} placeholder="e.g. Free delivery this weekend" className={INPUT} />
          </div>
          <div>
            <label htmlFor="bc-body" className="mb-1.5 block text-sm font-medium text-white/75">Message</label>
            <textarea id="bc-body" rows={4} value={body} maxLength={500} onChange={(e) => { setBody(e.target.value); setConfirming(false); }} className={INPUT} />
            <p className="mt-1 text-right text-xs text-white/35">{body.length}/500</p>
          </div>

          {(title || body) && (
            <div className="rounded-2xl bg-orange-500/10 p-4 ring-1 ring-orange-500/30">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-300/80">Preview</p>
              <p className="mt-1 font-semibold text-white">{title || "Title"}</p>
              <p className="text-sm text-white/60">{body || "Message"}</p>
            </div>
          )}

          {confirming ? (
            <div className="space-y-3 rounded-xl bg-amber-500/10 p-4 ring-1 ring-amber-500/30">
              <p className="text-sm font-semibold text-white">
                Send this to about {reach.toLocaleString("en-US")} {AUDIENCE_LABEL[audience].toLowerCase()}? It cannot be unsent.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirming(false)} className={`${BTN.secondary} flex-1`}>Edit</button>
                <button type="button" onClick={send} disabled={busy} className={`${BTN.primary} flex-1`}>{busy ? "Sending…" : "Send now"}</button>
              </div>
            </div>
          ) : (
            <button type="submit" className={`${BTN.primary} w-full py-3.5`}>
              <Icon name="mail" className="h-4 w-4" />
              Review and send
            </button>
          )}
        </form>
      </section>

      <section className="space-y-3 xl:col-span-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45">Sent</h2>
        {history === null ? (
          <Spinner />
        ) : history.length === 0 ? (
          <Empty icon="mail" title="No announcements yet" text="Announcements you send are listed here with read counts." />
        ) : (
          <ul className="space-y-2">
            {history.map((b) => (
              <li key={b.id} className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-white">{b.title}</p>
                  <span className="shrink-0 rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] text-white/70">{AUDIENCE_LABEL[b.audience] ?? b.audience}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-white/55">{b.body}</p>
                <p className="mt-2 text-xs text-white/40">
                  {fmtDate(b.sent_at)}{b.sent_by ? ` · ${b.sent_by}` : ""} · {b.read}/{b.recipients} read
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
