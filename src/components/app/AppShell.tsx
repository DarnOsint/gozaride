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
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-gray-50">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex min-h-9 items-center justify-between gap-3">
          <h1 className="min-w-0 truncate text-lg font-bold text-gray-900">{title}</h1>
          {action}
        </div>
      </header>

      <main className="flex-1 px-4 pb-32 pt-4">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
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
                      isActive ? "bg-orange-100 text-orange-700" : "text-gray-500"
                    }`}
                  >
                    {tab.icon}
                    {!!tab.badge && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold leading-none text-white">
                        {tab.badge > 9 ? "9+" : tab.badge}
                      </span>
                    )}
                  </span>
                  <span className={`text-[11px] font-semibold ${isActive ? "text-orange-700" : "text-gray-500"}`}>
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
