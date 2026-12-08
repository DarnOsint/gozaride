"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { BTN, Empty, ErrorNote, Spinner, errorText } from "./ui";

type Note = {
  id: string;
  title: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
};

export function AlertsTab({ token, onRead }: { token: string; onRead: () => void }) {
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

  if (items === null) {
    return error ? <ErrorNote message={error} /> : <Spinner label="Loading alerts" />;
  }

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-600">{unread > 0 ? `${unread} unread` : "You're all caught up"}</p>
        {unread > 0 && (
          <button type="button" onClick={markAllRead} disabled={busy} className={BTN.small + " text-orange-700 hover:bg-orange-50"}>
            Mark all read
          </button>
        )}
      </div>

      {error && <ErrorNote message={error} />}

      {items.length === 0 ? (
        <Empty icon="bell" title="No alerts yet" text="Order updates and account news will show up here." />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li
              key={n.id}
              className={`flex gap-3 rounded-2xl p-4 ring-1 ${
                n.read_at ? "bg-white ring-gray-200" : "bg-orange-50 ring-orange-200"
              }`}
            >
              <span
                className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-orange-500"}`}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-gray-900">{n.title}</p>
                {n.body && <p className="mt-0.5 break-words text-sm text-gray-600">{n.body}</p>}
                <p className="mt-1.5 text-xs text-gray-400">
                  {new Date(n.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
