"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { NotificationBell } from "@/components/NotificationBell";
import { Logo } from "@/components/Logo";

const DASHBOARD_BY_ROLE: Record<string, { href: string; label: string }> = {
  customer: { href: "/customer", label: "Order food" },
  rider: { href: "/rider", label: "Rider" },
  restaurant: { href: "/restaurant", label: "Restaurant" },
  admin: { href: "/admin", label: "Admin" },
};

const AUTH_ROUTES = new Set([
  "/signin",
  "/signup",
  "/forgot-password",
  "/reset-password",
]);

const APP_ROUTE_PREFIXES = ["/customer", "/rider", "/restaurant"];

export function SiteHeader() {
  const { user, ready, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const dashboard = user ? DASHBOARD_BY_ROLE[user.role] : null;

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Auth screens and the tabbed role apps render their own chrome.
  if (AUTH_ROUTES.has(pathname) || APP_ROUTE_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  // The homepage is dark, so the header switches to a dark glass treatment there.
  const dark = pathname === "/";

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur ${
        dark ? "border-white/10 bg-neutral-950/90 text-white" : "border-gray-200 bg-white/90"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo light={dark} />

        <div className="flex items-center gap-2">
          {ready && user ? (
            <>
              <NotificationBell />
              <Link
                href="/rewards"
                className={`hidden rounded-lg px-3 py-2 text-sm font-medium hover:text-orange-600 sm:inline-block ${dark ? "text-white/70" : "text-gray-600"}`}
              >
                Rewards
              </Link>
              <Link
                href="/profile"
                className={`hidden rounded-lg px-3 py-2 text-sm font-medium hover:text-orange-600 sm:inline-block ${dark ? "text-white/70" : "text-gray-600"}`}
              >
                Profile
              </Link>
              {dashboard && (
                <Link
                  href={dashboard.href}
                  className="hidden rounded-lg border border-orange-600 px-3 py-2 text-sm font-medium text-orange-600 hover:bg-orange-50 sm:inline-block"
                >
                  {dashboard.label}
                </Link>
              )}
              <button
                onClick={signOut}
                className={`rounded-lg px-3 py-2 text-sm font-medium text-white ${dark ? "bg-white/10 hover:bg-white/20" : "bg-gray-900 hover:bg-gray-700"}`}
              >
                Sign out
              </button>
            </>
          ) : (
            ready && (
              <>
                <Link
                  href="/signin"
                  className={
                    dark
                      ? "rounded-full px-4 py-2 text-sm font-medium text-white/80 hover:text-white"
                      : "rounded-lg border border-orange-600 px-3 py-2 text-sm font-medium text-orange-600 hover:bg-orange-50"
                  }
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className={`bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 ${dark ? "rounded-full" : "rounded-lg"}`}
                >
                  Sign up
                </Link>
              </>
            )
          )}
          {ready && user && (
            <button
              className={`rounded-lg p-2 sm:hidden ${dark ? "text-white hover:bg-white/10" : "text-gray-700 hover:bg-gray-100"}`}
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {open && user && (
        <nav className="border-t border-gray-200 bg-white px-4 py-3 sm:hidden" aria-label="Mobile menu">
          <ul className="space-y-1">
            {dashboard && (
              <li>
                <Link href={dashboard.href} className="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                  {dashboard.label}
                </Link>
              </li>
            )}
            <li>
              <Link href="/rewards" className="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Rewards
              </Link>
            </li>
            <li>
              <Link href="/profile" className="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Profile
              </Link>
            </li>
            <li>
              <button
                onClick={signOut}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Sign out
              </button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
