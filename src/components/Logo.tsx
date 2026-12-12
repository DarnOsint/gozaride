import Link from "next/link";

/** gradientId must be unique when two marks can be on the page and one may be hidden. */
export function LogoMark({ className = "h-9 w-9", gradientId = "gz-mark" }: { className?: string; gradientId?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FB923C" />
          <stop offset="0.55" stopColor="#EA580C" />
          <stop offset="1" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${gradientId})`} />
      <path d="M256 412 C256 412 130 290 130 216 A126 126 0 1 1 382 216 C382 290 256 412 256 412 Z" fill="#FFFFFF" />
      <path d="M196 218 H316 A60 60 0 0 1 196 218 Z" fill="#EA580C" />
      <rect x="186" y="208" width="140" height="14" rx="7" fill="#EA580C" />
      <path d="M232 186 V166 M256 184 V158 M280 186 V166" stroke="#EA580C" strokeWidth="12" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Gozaride home">
      <LogoMark />
      <span className={`text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-white"}`}>
        Goza<span className="text-orange-400">ride</span>
      </span>
    </Link>
  );
}
