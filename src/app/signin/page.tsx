"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { dashboardFor } from "@/lib/roles";
import {
  AUTH_SECONDARY,
  AuthLayout,
  AuthMessage,
  Field,
  OrDivider,
  PasswordField,
  SubmitButton,
} from "@/components/auth/AuthUI";

export default function SignInPage() {
  const { signIn, user, ready } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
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
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to order food, follow your rider or manage your deliveries."
    >
      {notice && (
        <div className="mb-5">
          <AuthMessage tone="success">{notice}</AuthMessage>
        </div>
      )}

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

        <div>
          <PasswordField
            id="password"
            label="Password"
            required
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="mt-2 flex justify-end">
            <Link href="/forgot-password" className="text-sm font-medium text-orange-400 hover:text-orange-400 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>

        {error && <AuthMessage tone="error">{error}</AuthMessage>}

        <SubmitButton busy={busy} label="Sign in" busyLabel="Signing in…" />
      </form>

      <OrDivider label="New to Gozaride?" />
      <Link href="/signup" className={AUTH_SECONDARY}>
        Create an account
      </Link>
    </AuthLayout>
  );
}
