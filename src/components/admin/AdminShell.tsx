"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { LogoMark } from "@/components/Logo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { initials } from "@/components/app/ui";

export type AdminSection<T extends string> = { id: T; label: string; icon: IconName; badge?: number };

/** Admin console frame: fixed left navigation on desktop, slide-in drawer on phones. */
export function AdminShell<T extends string>({
  sections,
  active,
  onChange,
  title,
  actions,
  toast,
  onChangePassword,
  children,
}: {
  sections: AdminSection<T>[];
  active: T;
  onChange: (id: T) => void;
  title: string;
  actions?: ReactNode;
  toast?: ReactNode;
  onChangePassword?: () => void;
  children: ReactNode;
}) {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [active]);

  const nav = (
    <nav aria-label="Admin sections" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
      {sections.map((s) => {
        const selected = s.id === active;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onChange(s.id)}
            aria-current={selected ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
              selected ? "bg-orange-500/15 text-white ring-1 ring-orange-500/30" : "text-white/60 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Icon name={s.icon} className={`h-5 w-5 shrink-0 ${selected ? "text-orange-400" : "text-white/40 group-hover:text-white/70"}`} />
            <span className="flex-1">{s.label}</span>
            {!!s.badge && (
              <span className="min-w-6 rounded-full bg-orange-600 px-1.5 py-0.5 text-center text-[11px] font-bold text-white">
                {s.badge > 99 ? "99+" : s.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const footer = user && (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-xl p-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-sm font-bold text-orange-400">
          {initials(user.full_name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{user.full_name}</p>
          <p className="truncate text-xs text-white/45">{user.email ?? "Admin"}</p>
        </div>
        {onChangePassword && (
          <button type="button" onClick={onChangePassword} aria-label="Change password" title="Change password" className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white">
            <Icon name="lock" className="h-5 w-5" />
          </button>
        )}
        <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white">
          <Icon name="logout" className="h-5 w-5" />
        </button>
      </div>
    </div>
  );

  // Rendered twice (desktop sidebar and phone drawer), so each copy needs its own gradient id.
  const brand = (gradientId: string) => (
    <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
      <LogoMark className="h-8 w-8" gradientId={gradientId} />
      <span className="text-lg font-extrabold tracking-tight text-white">
        Goza<span className="text-orange-500">ride</span>
      </span>
      <span className="ml-auto rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">Admin</span>
    </div>
  );

  return (
    <div className="min-h-dvh bg-neutral-950 text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/10 bg-neutral-950 lg:flex">
        {brand("gz-mark-sidebar")}
        {nav}
        {footer}
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <aside className="relative flex h-full w-72 flex-col border-r border-white/10 bg-neutral-950">
            {brand("gz-mark-drawer")}
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/10 bg-neutral-950/85 px-4 backdrop-blur-xl sm:px-6">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="-ml-1 rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden">
            <Icon name="menu" className="h-6 w-6" />
          </button>
          <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold tracking-tight">{title}</h1>
          {actions}
        </header>
        <main className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-64 bg-[radial-gradient(ellipse_at_top,rgba(234,88,12,0.12),transparent_70%)]" aria-hidden />
          <div className="relative">{children}</div>
        </main>
      </div>
      {toast}
    </div>
  );
}
