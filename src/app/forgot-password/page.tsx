"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AUTH_PRIMARY,
  AUTH_SECONDARY,
  AuthLayout,
  AuthMessage,
  Field,
  OrDivider,
  SubmitButton,
} from "@/components/auth/AuthUI";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setDevCode(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        dev_code?: string;
      };
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      setMessage(data.message ?? "If an account matches, we sent a reset code.");
      if (data.dev_code) setDevCode(data.dev_code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset code");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Forgot password"
      subtitle="We will send a reset code to the email address or phone number on your account."
    >
      {message ? (
        <div className="space-y-4">
          <AuthMessage tone="success">{message}</AuthMessage>
          {devCode && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
              Development only - reset code: <strong className="tracking-widest">{devCode}</strong>
            </p>
          )}
          <Link
            href={`/reset-password?identifier=${encodeURIComponent(identifier.trim())}`}
            className={AUTH_PRIMARY}
          >
            Enter reset code
          </Link>
          <Link href="/signin" className={AUTH_SECONDARY}>
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <Field
            id="identifier"
            label="Email or phone"
            icon="user"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com or +211 921 234 567"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
          {error && <AuthMessage tone="error">{error}</AuthMessage>}
          <SubmitButton busy={busy} label="Send reset code" busyLabel="Sending…" />
          <OrDivider label="Remembered it?" />
          <Link href="/signin" className={AUTH_SECONDARY}>
            Back to sign in
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}
