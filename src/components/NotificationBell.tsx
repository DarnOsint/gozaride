"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/client";

type Notification = {
  id: string;
  title: string;
  body: string | null;
  kind: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

/** Header bell for roles that use the classic header. Tabbed apps show alerts in their own tab. */
export function NotificationBell() {
  const { user, token } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api<{ notifications: Notification[]; unread: number }>("/api/notifications", { token });
      setItems(data.notifications);
      setUnread(data.unread);
    } catch {
      // Keep the last known state on transient errors.
    }
  }, [token]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnread(0);
      return;
    }
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [user, load]);

  async function markAllRead() {
    if (!token) return;
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    try {
      await api("/api/notifications/read", { token, body: {} });
    } catch {
      // The next reload reconciles the state.
    }
  }

  if (!user) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg p-2 text-white/75 hover:bg-white/[0.07]"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        aria-expanded={open}
      >
        <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 11-6 0"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-orange-600 px-1 text-xs font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-white/10 bg-neutral-900 shadow-lg">
          <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs font-medium text-orange-400 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-80 overflow-y-auto overscroll-contain">
            {items.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-white/50">No notifications yet.</li>
            )}
            {items.map((n) => (
              <li key={n.id} className={`border-b border-white/5 px-4 py-3 ${n.read_at ? "" : "bg-orange-50/60"}`}>
                <p className="break-words text-sm font-medium">{n.title}</p>
                {n.body && <p className="mt-0.5 break-words text-xs text-white/60">{n.body}</p>}
                <p className="mt-1 text-[11px] text-white/35">{new Date(n.created_at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
