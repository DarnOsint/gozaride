"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * The active tab, mirrored in the URL hash (#orders) so a reload or a shared
 * link opens the same tab, and the browser back button moves between tabs.
 */
export function useHashTab<T extends string>(tabs: readonly T[], fallback: T): [T, (tab: T) => void] {
  const [tab, setTabState] = useState<T>(fallback);

  useEffect(() => {
    const read = () => {
      const hash = window.location.hash.slice(1) as T;
      setTabState(tabs.includes(hash) ? hash : fallback);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // tabs is a constant list per app; listing it would re-subscribe every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fallback]);

  const setTab = useCallback((next: T) => {
    setTabState(next);
    if (window.location.hash.slice(1) !== next) window.location.hash = next;
    window.scrollTo({ top: 0 });
  }, []);

  return [tab, setTab];
}
