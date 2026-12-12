"use client";

import Link from "next/link";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LogoMark } from "@/components/Logo";

export const AUTH_SECONDARY =
  "flex w-full items-center justify-center rounded-xl border border-white/15 py-3 text-[15px] font-semibold text-white/90 transition hover:border-orange-500/60 hover:bg-white/[0.04] hover:text-orange-400";

export const AUTH_PRIMARY =
  "flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-[15px] font-semibold text-white shadow-[0_10px_40px_-10px_rgba(234,88,12,0.9)] transition hover:-translate-y-0.5 hover:bg-orange-500";

const AUTH_INPUT =
  "w-full rounded-xl border border-white/15 bg-white/[0.04] py-3 text-[15px] text-white placeholder:text-white/35 transition focus:border-orange-500 focus:bg-white/[0.06] focus:outline-none focus:ring-4 focus:ring-orange-500/15";

/** Dark hero glow with the brand mark and a glass card. Used by every auth screen. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-neutral-950">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute -top-48 left-1/2 h-[36rem] w-[48rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(234,88,12,0.35),transparent)]" />
        <div className="absolute inset-0 [background-image:radial-gradient(#ffffff14_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black_25%,transparent_65%)]" />
      </div>
      <section className="px-6 pb-8 pt-14 text-center text-white">
        <div className="mx-auto flex max-w-md flex-col items-center">
          <Link href="/" aria-label="Gozaride home" className="rounded-2xl shadow-[0_0_40px_-8px_rgba(234,88,12,0.8)]">
            <LogoMark className="h-14 w-14" />
          </Link>
          <h1 className="mt-7 font-display text-4xl font-bold tracking-tight">{title}</h1>
          <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-white/60">{subtitle}</p>
        </div>
      </section>
      <div className="relative mx-auto max-w-md px-5 pb-16">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">{children}</div>
      </div>
    </div>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  id: string;
  icon?: IconName;
  hint?: string;
  trailing?: ReactNode;
};

export function Field({ label, id, icon, hint, trailing, className = "", ...input }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-white/75">
        {label}
      </label>
      <div className="relative">
        {icon && <Icon name={icon} className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35" />}
        <input
          id={id}
          className={`${AUTH_INPUT} ${icon ? "pl-11" : "px-4"} ${trailing ? "pr-12" : "pr-4"} ${className}`}
          {...input}
        />
        {trailing}
      </div>
      {hint && <p className="mt-1.5 text-xs text-white/50">{hint}</p>}
    </div>
  );
}

export function PasswordField({ label, id, hint, ...input }: Omit<FieldProps, "icon" | "trailing" | "type">) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      id={id}
      label={label}
      icon="lock"
      hint={hint}
      type={shown ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          title={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-white/35 transition hover:text-orange-400 focus-visible:text-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
        >
          <Icon name={shown ? "eye-off" : "eye"} className="h-5 w-5" />
        </button>
      }
      {...input}
    />
  );
}

export function AuthMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const isError = tone === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-snug ${
        isError ? "border-red-500/30 bg-red-500/10 text-red-300" : "border-green-500/30 bg-green-500/10 text-green-300"
      }`}
    >
      <Icon
        name={isError ? "alert" : "check-circle"}
        className={`mt-0.5 h-5 w-5 shrink-0 ${isError ? "text-red-400" : "text-green-400"}`}
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className={`${AUTH_PRIMARY} disabled:translate-y-0 disabled:opacity-60`}
    >
      {busy ? (
        <>
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
          {busyLabel}
        </>
      ) : (
        <>
          {label}
          <Icon name="arrow" className="h-4 w-4" />
        </>
      )}
    </button>
  );
}

export function OrDivider({ label }: { label: string }) {
  return (
    <div className="my-7 flex items-center gap-3 text-sm text-white/50">
      <span className="h-px flex-1 bg-white/10" />
      {label}
      <span className="h-px flex-1 bg-white/10" />
    </div>
  );
}
