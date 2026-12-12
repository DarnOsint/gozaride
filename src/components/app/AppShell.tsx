"use client";

import type { ReactNode } from "react";

export type AppTab<T extends string> = {
  id: T;
  label: string;
  icon: ReactNode;
  badge?: number;
};

type Props<T extends string> = {
  title: string;
  tabs: AppTab<T>[];
  active: T;
  onChange: (id: T) => void;
  action?: ReactNode;
  toast?: ReactNode;
  children: ReactNode;
};

/** Phone-style app frame: top bar, scrolling content and a fixed bottom tab bar. */
export function AppShell<T extends string>({ title, tabs, active, onChange, action, toast, children }: Props<T>) {
  return (
    <div className="relative mx-auto flex min-h-dvh max-w-lg flex-col bg-neutral-950">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(234,88,12,0.18),transparent_70%)]" aria-hidden />
      <header className="sticky top-0 z-30 border-b border-white/10 bg-neutral-950/80 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex min-h-9 items-center justify-between gap-3">
          <h1 className="min-w-0 truncate font-display text-xl font-bold tracking-tight text-white">{title}</h1>
          {action}
        </div>
      </header>

      <main className="relative flex-1 px-4 pb-32 pt-4">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-white/10 bg-neutral-950/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => {
            const isActive = tab.id === active;
            return (
              <li key={tab.id}>
                <button
                  type="button"
                  onClick={() => onChange(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className="flex w-full flex-col items-center gap-0.5 py-2 transition active:scale-95"
                >
                  <span
                    className={`relative flex h-8 w-14 items-center justify-center rounded-full transition ${
                      isActive ? "bg-orange-500/15 text-orange-400 shadow-[0_0_24px_-6px_rgba(234,88,12,0.7)]" : "text-white/45"
                    }`}
                  >
                    {tab.icon}
                    {!!tab.badge && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold leading-none text-white">
                        {tab.badge > 9 ? "9+" : tab.badge}
                      </span>
                    )}
                  </span>
                  <span className={`text-[11px] font-semibold ${isActive ? "text-orange-400" : "text-white/45"}`}>
                    {tab.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {toast}
    </div>
  );
}
