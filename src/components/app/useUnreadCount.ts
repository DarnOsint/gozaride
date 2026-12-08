"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

/** Unread notification count for the tab badge, refreshed every 30 seconds. */
export function useUnreadCount(token: string | null) {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api<{ unread: number }>("/api/notifications", { token });
      setUnread(data.unread);
    } catch {
      // Keep the last known count on transient errors.
    }
  }, [token]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  return { unread, refresh };
}
