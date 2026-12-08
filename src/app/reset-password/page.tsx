"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AUTH_SECONDARY,
  AuthLayout,
  AuthMessage,
  Field,
  PasswordField,
  SubmitButton,
} from "@/components/auth/AuthUI";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Email links arrive with ?identifier=...&code=... already filled in.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("identifier");
    const c = params.get("code");
    if (id) setIdentifier(id);
    if (c) setCode(c);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          code: code.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      router.push("/signin?reset=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset the password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter the code we sent to your email or phone, then pick a new password."
    >
      <form onSubmit={onSubmit} className="space-y-4">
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
        <Field
          id="code"
          label="Reset code"
          icon="check-circle"
          type="text"
          required
          minLength={6}
          maxLength={16}
          autoComplete="one-time-code"
          placeholder="ABCD2345"
          className="uppercase tracking-widest"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <PasswordField
          id="password"
          label="New password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          id="confirm"
          label="Confirm new password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        {error && <AuthMessage tone="error">{error}</AuthMessage>}
        <div className="pt-1">
          <SubmitButton busy={busy} label="Update password" busyLabel="Updating…" />
        </div>
        <Link href="/signin" className={AUTH_SECONDARY}>
          Back to sign in
        </Link>
      </form>
    </AuthLayout>
  );
}
