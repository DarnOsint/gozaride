"use client";

import { useEffect, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

export const TABLE = "w-full min-w-[720px] text-left text-sm";
export const TH = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/40";
export const TD = "px-4 py-3 align-middle";
export const ROW = "border-t border-white/5 transition hover:bg-white/[0.03]";

/** Rounded glass container for a table that scrolls sideways on small screens. */
export function TableCard({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-2xl bg-white/[0.03] ring-1 ring-white/10">{children}</div>;
}

/** Right-hand detail panel on desktop, full screen on phones. */
export function Panel({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-neutral-950 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-bold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-white/50">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      </div>
    </div>
  );
}

export function KPI({ label, value, hint, tone = "default" }: { label: string; value: string; hint?: string; tone?: "default" | "good" | "accent" | "warn" }) {
  const color = { default: "text-white", good: "text-green-400", accent: "text-orange-400", warn: "text-amber-300" }[tone];
  return (
    <div className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
      <p className="text-xs font-semibold uppercase tracking-wider text-white/45">{label}</p>
      <p className={`mt-2 font-display text-3xl font-bold tracking-tight ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-white/45">{hint}</p>}
    </div>
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 text-sm">
      <span className="text-white/45">
        Page {page} of {totalPages}
      </span>
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg px-3 py-1.5 text-white/75 ring-1 ring-white/10 hover:bg-white/10 disabled:opacity-40">
        Previous
      </button>
      <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="rounded-lg px-3 py-1.5 text-white/75 ring-1 ring-white/10 hover:bg-white/10 disabled:opacity-40">
        Next
      </button>
    </div>
  );
}

export function Dot({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className={`h-2 w-2 rounded-full ${on ? "bg-green-400" : "bg-white/25"}`} aria-hidden />
      <span className={on ? "text-green-300" : "text-white/50"}>{label}</span>
    </span>
  );
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
