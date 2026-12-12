"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Icon, type IconName } from "@/components/ui/Icon";
import { timeAgo } from "./orders";
import { BTN, Empty, ErrorNote, Spinner, errorText } from "./ui";

type Note = {
  id: string;
  title: string;
  body: string | null;
  kind: string;
  data: { order_id?: string } | null;
  created_at: string;
  read_at: string | null;
};

const KIND_ICON: Record<string, IconName> = {
  order_update: "receipt",
  order_new: "store",
  payout: "wallet",
  welcome: "gift",
};

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return "Earlier";
}

/**
 * Notification inbox. Tapping an alert marks it read and, when it is about an
 * order, opens that order through onOpenOrder.
 */
export function AlertsTab({
  token,
  onRead,
  onOpenOrder,
}: {
  token: string;
  onRead: () => void;
  onOpenOrder?: (orderId: string) => void;
}) {
  const [items, setItems] = useState<Note[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ notifications: Note[] }>("/api/notifications", { token });
      setItems(data.notifications);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token]);

  useEffect(() => {
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [load]);

  async function markAllRead() {
    setBusy(true);
    try {
      await api("/api/notifications/read", { token, body: {} });
      await load();
      onRead();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function open(note: Note) {
    if (!note.read_at) {
      // Optimistic: the dot clears immediately, the server catches up.
      setItems((list) => list?.map((n) => (n.id === note.id ? { ...n, read_at: new Date().toISOString() } : n)) ?? null);
      api("/api/notifications/read", { token, body: { id: note.id } })
        .then(onRead)
        .catch(() => undefined);
    }
    const orderId = note.data?.order_id;
    if (orderId && onOpenOrder) onOpenOrder(orderId);
  }

  if (items === null) {
    return error ? <ErrorNote message={error} /> : <Spinner label="Loading alerts" />;
  }

  const unread = items.filter((n) => !n.read_at).length;
  const groups = new Map<string, Note[]>();
  for (const n of items) groups.set(dayLabel(n.created_at), [...(groups.get(dayLabel(n.created_at)) ?? []), n]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-white/60">{unread > 0 ? `${unread} unread` : "You're all caught up"}</p>
        {unread > 0 && (
          <button type="button" onClick={markAllRead} disabled={busy} className={BTN.small + " text-orange-400 hover:bg-orange-500/10"}>
            Mark all read
          </button>
        )}
      </div>

      {error && <ErrorNote message={error} />}

      {items.length === 0 ? (
        <Empty icon="bell" title="No alerts yet" text="Order updates and account news will show up here." />
      ) : (
        [...groups.entries()].map(([day, notes]) => (
          <section key={day} className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/40">{day}</h2>
            <ul className="space-y-2">
              {notes.map((n) => {
                const linksToOrder = Boolean(n.data?.order_id && onOpenOrder);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => open(n)}
                      className={`flex w-full gap-3 rounded-2xl p-4 text-left ring-1 transition active:scale-[0.99] ${
                        n.read_at ? "bg-white/[0.03] ring-white/10 hover:bg-white/[0.05]" : "bg-orange-500/10 ring-orange-500/30"
                      }`}
                    >
                      <span
                        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          n.read_at ? "bg-white/[0.06] text-white/50" : "bg-orange-500/15 text-orange-400"
                        }`}
                      >
                        <Icon name={KIND_ICON[n.kind] ?? "bell"} className="h-5 w-5" />
                        {!n.read_at && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-orange-500 ring-2 ring-neutral-950" aria-label="Unread" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={`break-words ${n.read_at ? "font-medium text-white/80" : "font-semibold text-white"}`}>{n.title}</span>
                          <span className="shrink-0 text-xs text-white/35">{timeAgo(n.created_at)}</span>
                        </span>
                        {n.body && <span className="mt-0.5 block break-words text-sm text-white/55">{n.body}</span>}
                        {linksToOrder && (
                          <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-orange-400">
                            View order
                            <Icon name="chevron" className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
