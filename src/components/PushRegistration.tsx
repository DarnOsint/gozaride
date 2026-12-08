"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/client";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/** Registers this browser for Web Push once per session, when the server has VAPID keys. */
export function PushRegistration() {
  const { user, token } = useAuth();
  const registered = useRef(false);

  useEffect(() => {
    if (!user || !token || registered.current) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    registered.current = true;
    (async () => {
      try {
        const cfg = await api<{ enabled: boolean; publicKey: string | null }>("/api/notifications/public-key");
        if (!cfg.enabled || !cfg.publicKey) return;
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        const sub =
          existing ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(cfg.publicKey) as BufferSource,
          }));
        const json = sub.toJSON();
        await api("/api/notifications/subscribe", {
          token,
          body: { endpoint: json.endpoint, keys: json.keys },
        });
      } catch {
        // Push is best-effort; in-app notifications still work.
      }
    })();
  }, [user, token]);

  return null;
}
