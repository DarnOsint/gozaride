"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth, type Role } from "@/context/AuthContext";
import { dashboardFor } from "@/lib/roles";
import { Icon, type IconName } from "@/components/ui/Icon";
import {
  AUTH_SECONDARY,
  AuthLayout,
  AuthMessage,
  Field,
  OrDivider,
  PasswordField,
  SubmitButton,
} from "@/components/auth/AuthUI";

type SignupRole = Exclude<Role, "admin">;

const ROLES: { value: SignupRole; label: string; help: string; icon: IconName }[] = [
  { value: "customer", label: "Customer", help: "Order food", icon: "food" },
  { value: "rider", label: "Rider", help: "Deliver and earn", icon: "bike" },
  { value: "restaurant", label: "Restaurant", help: "Fulfil orders", icon: "store" },
];

export default function SignUpPage() {
  const { signUp, user, ready } = useAuth();
  const router = useRouter();
  const [role, setRole] = useState<SignupRole>("customer");
  const [fullName, setFullName] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [referral, setReferral] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Prefill the referral code when arriving via an invite link (?ref=CODE).
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) setReferral(ref.toUpperCase());
  }, []);

  useEffect(() => {
    if (ready && user) router.replace(dashboardFor(user.role));
  }, [ready, user, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() && !phone.trim()) {
      setError("Add an email address or a phone number");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const signedUp = await signUp({
        full_name: fullName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        password,
        role,
        referral_code: referral.trim() || undefined,
        restaurant_name: role === "restaurant" ? restaurantName.trim() || undefined : undefined,
      });
      router.push(dashboardFor(signedUp.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setBusy(false);
    }
  }

  const passwordsMatch = confirm.length > 0 && confirm === password;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join Gozaride to order food, deliver orders or run your kitchen."
    >
      <form onSubmit={onSubmit} className="space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-white/75">I want to</legend>
          <div role="radiogroup" className="grid grid-cols-3 gap-2">
            {ROLES.map((r) => {
              const selected = role === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setRole(r.value)}
                  className={`flex flex-col items-center gap-2 rounded-2xl border px-2 py-3.5 text-center transition ${
                    selected
                      ? "border-orange-500 bg-orange-500/10 ring-4 ring-orange-500/10"
                      : "border-white/10 hover:border-orange-500/40"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full ${
                      selected ? "bg-orange-600 text-white" : "bg-white/[0.07] text-white/50"
                    }`}
                  >
                    <Icon name={r.icon} className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold text-white">{r.label}</span>
                  <span className="text-[11px] leading-tight text-white/50">{r.help}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-4">
          <Field
            id="full-name"
            label="Full name"
            icon="user"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          {role === "restaurant" && (
            <Field
              id="restaurant-name"
              label="Restaurant name"
              icon="store"
              required
              minLength={2}
              maxLength={120}
              value={restaurantName}
              onChange={(e) => setRestaurantName(e.target.value)}
            />
          )}
        </div>

        <div className="space-y-4">
          <Field
            id="email"
            label="Email"
            icon="mail"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field
            id="phone"
            label="Phone"
            icon="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+211 921 234 567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            hint="Add an email, a phone number or both. You can sign in with either."
          />
        </div>

        <div className="space-y-4">
          <PasswordField
            id="password"
            label="Password"
            required
            minLength={8}
            autoComplete="new-password"
            hint="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordField
            id="confirm"
            label="Confirm password"
            required
            minLength={8}
            autoComplete="new-password"
            hint={passwordsMatch ? "Passwords match" : undefined}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>

        <Field
          id="referral"
          label="Referral code (optional)"
          placeholder="e.g. ABC234XY"
          maxLength={16}
          autoCapitalize="characters"
          value={referral}
          onChange={(e) => setReferral(e.target.value.toUpperCase())}
          hint="Both of you get bonus points when you sign up."
        />

        {error && <AuthMessage tone="error">{error}</AuthMessage>}

        <SubmitButton busy={busy} label="Create account" busyLabel="Creating account…" />
      </form>

      <OrDivider label="Already registered?" />
      <Link href="/signin" className={AUTH_SECONDARY}>
        Sign in
      </Link>
    </AuthLayout>
  );
}
