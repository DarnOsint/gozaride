import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ORDER_STATUS_LABEL } from "@/lib/orderTransitions";

export const BTN = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_-10px_rgba(234,88,12,0.8)] transition hover:bg-orange-500 disabled:opacity-50 disabled:shadow-none",
  dark:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-neutral-950 transition hover:bg-white/85 disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white/90 transition hover:border-orange-500/60 hover:text-orange-400 disabled:opacity-50",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-400 transition hover:bg-red-500/15 disabled:opacity-50",
  success:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-500 disabled:opacity-50",
  small:
    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50",
} as const;

export const INPUT =
  "w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-3 text-[15px] text-white placeholder:text-white/35 transition focus:border-orange-500 focus:bg-white/[0.06] focus:outline-none focus:ring-4 focus:ring-orange-500/15";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 ${className}`}>{children}</div>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight text-white">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-400">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="mt-3 font-semibold text-white">{title}</p>
      {text && <p className="mt-1 text-sm text-white/50">{text}</p>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-white/50">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/10 border-t-orange-500" aria-hidden />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      {message}
    </p>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-300",
  confirmed: "bg-blue-500/10 text-blue-400",
  preparing: "bg-violet-500/10 text-violet-400",
  ready_for_pickup: "bg-teal-500/10 text-teal-400",
  out_for_delivery: "bg-orange-500/10 text-orange-400",
  delivered: "bg-green-500/10 text-green-400",
  completed: "bg-green-500/10 text-green-400",
  settled: "bg-green-500/10 text-green-400",
  active: "bg-green-500/10 text-green-400",
  cancelled: "bg-red-500/10 text-red-400",
  failed: "bg-red-500/10 text-red-400",
  rejected: "bg-red-500/10 text-red-400",
  inactive: "bg-red-500/10 text-red-400",
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
        STATUS_STYLE[status] ?? "bg-white/[0.07] text-white/60"
      }`}
    >
      {label ?? ORDER_STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/10 bg-neutral-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-xl font-bold tracking-tight text-white">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "good" | "accent" }) {
  const valueClass = tone === "good" ? "text-green-400" : tone === "accent" ? "text-orange-400" : "text-white";
  return (
    <div className="min-w-0 rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/10">
      <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-white/50">{label}</p>
      <p className={`mt-1 truncate font-display text-xl font-bold ${valueClass}`}>{value}</p>
    </div>
  );
}

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="shrink-0 text-white/50">{label}</span>
      <span className="min-w-0 truncate font-medium text-white">{value}</span>
    </div>
  );
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong";
}

/** Pill-style segmented filter with optional counts. */
export function Segments<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(o.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
              selected ? "bg-white text-neutral-950" : "bg-white/[0.06] text-white/70 ring-1 ring-white/10 hover:bg-white/10"
            }`}
          >
            {o.label}
            {o.count !== undefined && o.count > 0 && (
              <span
                className={`min-w-5 rounded-full px-1.5 text-center text-xs font-bold ${
                  selected ? "bg-orange-600 text-white" : "bg-white/10 text-white/80"
                }`}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Search field with a leading icon, styled to match INPUT. */
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <svg className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.2-5.2M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${INPUT} pl-11`}
      />
    </div>
  );
}
