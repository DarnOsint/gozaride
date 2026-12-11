/**
 * Canonical public URL of the app, used for share links and emails.
 *
 * Prefers NEXT_PUBLIC_APP_URL (set in Vercel), falls back to the current
 * origin in the browser and finally to the production domain.
 */
export function appUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "https://www.gozaride.com";
}
