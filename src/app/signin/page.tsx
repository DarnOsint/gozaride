"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { dashboardFor } from "@/lib/roles";

const INPUT =
  "w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 text-[15px] text-gray-900 placeholder:text-gray-400 transition focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/15";

export default function SignInPage() {
  const { signIn, user, ready } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The PWA launches here, so skip the form when a session is already restored.
  useEffect(() => {
    if (ready && user) router.replace(dashboardFor(user.role));
  }, [ready, user, router]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reset") === "1") {
      setNotice("Password updated. Sign in with your new password.");
    }
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const signedIn = await signIn(identifier.trim(), password);
      router.push(dashboardFor(signedIn.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-orange-400 via-orange-600 to-orange-700 px-6 pb-20 pt-12 text-white">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="relative mx-auto max-w-md">
          <div className="inline-flex rounded-2xl bg-white p-1 shadow-lg shadow-orange-900/20">
            <Image src="/icons/icon-192.png" alt="" width={56} height={56} priority className="rounded-xl" />
          </div>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-white/90">
            Sign in to order food, follow your rider or manage your deliveries.
          </p>
        </div>
      </section>

      <div className="relative mx-auto -mt-12 max-w-md px-5 pb-16">
        <div className="rounded-3xl bg-white p-6 shadow-xl shadow-orange-900/10 ring-1 ring-gray-200 sm:p-8">
          {notice && (
            <p
              role="status"
              className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
            >
              <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
              {notice}
            </p>
          )}

          <form onSubmit={onSubmit} className="space-y-5" autoComplete="on">
            <div>
              <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium text-gray-700">
                Email or phone
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  id="identifier"
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@example.com or +211 921 234 567"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={INPUT}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium text-gray-700">
                  Password
                </label>
                <Link href="/forgot-password" className="text-sm font-medium text-orange-600 hover:text-orange-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${INPUT} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-gray-400 transition hover:text-orange-600 focus-visible:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
                >
                  {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-snug text-red-800"
              >
                <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:-translate-y-0.5 hover:bg-orange-700 disabled:translate-y-0 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowIcon className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 flex items-center gap-3 text-sm text-gray-500">
            <span className="h-px flex-1 bg-gray-200" />
            New to Gozaride?
            <span className="h-px flex-1 bg-gray-200" />
          </div>
          <Link
            href="/signup"
            className="mt-4 flex w-full items-center justify-center rounded-xl border border-gray-300 py-3 text-[15px] font-semibold text-gray-800 transition hover:border-orange-400 hover:text-orange-700"
          >
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}

type IconProps = { className?: string };

function svg(children: React.ReactNode) {
  return function Icon({ className }: IconProps) {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
        {children}
      </svg>
    );
  };
}

const UserIcon = svg(<path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6.75a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0" />);
const LockIcon = svg(
  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V7.5a4.5 4.5 0 10-9 0v3m-1.5 0h12a1.5 1.5 0 011.5 1.5v7.5a1.5 1.5 0 01-1.5 1.5h-12a1.5 1.5 0 01-1.5-1.5V12a1.5 1.5 0 011.5-1.5z" />,
);
const EyeIcon = svg(
  <>
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </>,
);
const EyeOffIcon = svg(
  <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />,
);
const CheckIcon = svg(<path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />);
const AlertIcon = svg(<path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />);
const ArrowIcon = svg(<path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />);
