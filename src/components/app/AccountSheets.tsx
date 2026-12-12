"use client";

import { useState, type FormEvent } from "react";
import { useAuth, type User } from "@/context/AuthContext";
import { api } from "@/lib/client";
import type { ToastFn } from "./Toast";
import { BTN, ErrorNote, INPUT, Sheet, errorText } from "./ui";

const LABEL = "mb-1.5 block text-sm font-medium text-white/75";

export function EditProfileSheet({
  token,
  user,
  toast,
  onClose,
}: {
  token: string;
  user: User;
  toast: ToastFn;
  onClose: () => void;
}) {
  const { updateSession } = useAuth();
  const [name, setName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [currency, setCurrency] = useState(user.default_currency);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Enter your full name");
    if (!phone.trim() && !user.email) return setError("Keep a phone number: it is how you sign in");
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ user: User }>("/api/auth/me", {
        token,
        method: "PATCH",
        body: { full_name: name.trim(), phone: phone.trim(), default_currency: currency },
      });
      updateSession(res.user);
      toast("Profile updated");
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="profile-name" className={LABEL}>Full name</label>
          <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={INPUT} />
        </div>
        <div>
          <label htmlFor="profile-phone" className={LABEL}>Phone</label>
          <input
            id="profile-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+211 921 234 567"
            autoComplete="tel"
            className={INPUT}
          />
          <p className="mt-1.5 text-xs text-white/45">Riders and restaurants use this to reach you about an order.</p>
        </div>
        <div>
          <p className={LABEL}>Preferred currency</p>
          <div className="grid grid-cols-2 gap-2">
            {(["usd", "ssp"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                aria-pressed={currency === c}
                className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  currency === c ? "bg-orange-600 text-white" : "bg-white/[0.04] text-white/70 ring-1 ring-white/10"
                }`}
              >
                {c === "usd" ? "US dollars" : "South Sudanese pounds"}
              </button>
            ))}
          </div>
        </div>
        {user.email && <p className="text-xs text-white/45">Email: {user.email}. Contact support to change it.</p>}
        {error && <ErrorNote message={error} />}
        <button type="submit" disabled={busy} className={`${BTN.primary} w-full py-3.5`}>
          {busy ? "Saving…" : "Save profile"}
        </button>
      </form>
    </Sheet>
  );
}

export function ChangePasswordSheet({ token, toast, onClose }: { token: string; toast: ToastFn; onClose: () => void }) {
  const { user, updateSession } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setError("Your new password needs at least 8 characters");
    if (next !== confirm) return setError("The new passwords do not match");
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ token: string }>("/api/auth/change-password", {
        token,
        body: { current_password: current, new_password: next },
      });
      // Older tokens are now rejected, so keep this device signed in with the new one.
      if (user) updateSession(user, res.token);
      toast("Password changed. Other devices were signed out.");
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Change password" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="pw-current" className={LABEL}>Current password</label>
          <input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className={INPUT} />
        </div>
        <div>
          <label htmlFor="pw-new" className={LABEL}>New password</label>
          <input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className={INPUT} />
          <p className="mt-1.5 text-xs text-white/45">At least 8 characters.</p>
        </div>
        <div>
          <label htmlFor="pw-confirm" className={LABEL}>Confirm new password</label>
          <input id="pw-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className={INPUT} />
        </div>
        {error && <ErrorNote message={error} />}
        <button type="submit" disabled={busy || !current || !next} className={`${BTN.primary} w-full py-3.5`}>
          {busy ? "Saving…" : "Change password"}
        </button>
      </form>
    </Sheet>
  );
}
