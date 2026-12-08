"use client";

import Image from "next/image";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";

export const AUTH_SECONDARY =
  "flex w-full items-center justify-center rounded-xl border border-gray-300 py-3 text-[15px] font-semibold text-gray-800 transition hover:border-orange-400 hover:text-orange-700";

export const AUTH_PRIMARY =
  "flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-[15px] font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:-translate-y-0.5 hover:bg-orange-700";

const AUTH_INPUT =
  "w-full rounded-xl border border-gray-300 bg-white py-3 text-[15px] text-gray-900 placeholder:text-gray-400 transition focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/15";

/** Centred brand header with the white card overlapping it. Used by every auth screen. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-orange-400 via-orange-600 to-orange-700 px-6 pb-20 pt-12 text-center text-white">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-20 -right-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="relative mx-auto flex max-w-md flex-col items-center">
          <div className="rounded-2xl bg-white p-1 shadow-lg shadow-orange-900/20">
            <Image src="/icons/icon-192.png" alt="Gozaride" width={56} height={56} priority className="rounded-xl" />
          </div>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-white/90">{subtitle}</p>
        </div>
      </section>
      <div className="relative mx-auto -mt-12 max-w-md px-5 pb-16">
        <div className="rounded-3xl bg-white p-6 shadow-xl shadow-orange-900/10 ring-1 ring-gray-200 sm:p-8">{children}</div>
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
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
      </label>
      <div className="relative">
        {icon && <Icon name={icon} className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />}
        <input
          id={id}
          className={`${AUTH_INPUT} ${icon ? "pl-11" : "px-4"} ${trailing ? "pr-12" : "pr-4"} ${className}`}
          {...input}
        />
        {trailing}
      </div>
      {hint && <p className="mt-1.5 text-xs text-gray-500">{hint}</p>}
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
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-gray-400 transition hover:text-orange-600 focus-visible:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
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
        isError ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"
      }`}
    >
      <Icon
        name={isError ? "alert" : "check-circle"}
        className={`mt-0.5 h-5 w-5 shrink-0 ${isError ? "text-red-600" : "text-green-600"}`}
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
    <div className="my-7 flex items-center gap-3 text-sm text-gray-500">
      <span className="h-px flex-1 bg-gray-200" />
      {label}
      <span className="h-px flex-1 bg-gray-200" />
    </div>
  );
}
