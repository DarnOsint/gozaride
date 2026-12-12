"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

export type ToastTone = "success" | "error";
export type ToastFn = (text: string, tone?: ToastTone) => void;

type ToastState = { id: number; text: string; tone: ToastTone };

/** One transient message at a time, shown above the tab bar and auto-dismissed. */
export function useToast(): { toast: ToastFn; node: ReactNode } {
  const [state, setState] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const toast = useCallback<ToastFn>((text, tone = "success") => {
    clearTimeout(timer.current);
    setState({ id: Date.now(), text, tone });
    timer.current = setTimeout(() => setState(null), 3500);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const node = state ? <ToastView key={state.id} text={state.text} tone={state.tone} /> : null;
  return { toast, node };
}

function ToastView({ text, tone }: { text: string; tone: ToastTone }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-50 mx-auto flex max-w-lg justify-center px-4"
    >
      <div
        className={`flex max-w-full items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-2xl shadow-black/50 backdrop-blur-xl ${
          tone === "error" ? "bg-red-600" : "bg-neutral-800/95 ring-1 ring-white/10"
        }`}
      >
        <Icon name={tone === "error" ? "alert" : "check"} className="h-4 w-4 shrink-0" />
        <span className="min-w-0 break-words">{text}</span>
      </div>
    </div>
  );
}
