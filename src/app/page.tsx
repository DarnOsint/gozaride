import Link from "next/link";
import { LaunchRedirect } from "@/components/LaunchRedirect";
import { Logo } from "@/components/Logo";

export const metadata = {
  title: "Gozaride - Food delivery across South Sudan",
  description:
    "Order from local restaurants and pay cash on delivery. Live tracking, prices in USD and SSP, and riders you can rate.",
};

const TRUST = [
  { icon: "💵", label: "Pay cash on delivery" },
  { icon: "📍", label: "Track your rider live" },
  { icon: "💱", label: "Prices in USD and SSP" },
  { icon: "⭐", label: "Rate riders and restaurants" },
];

const STEPS = [
  {
    n: "01",
    title: "Pick a restaurant",
    text: "Browse open restaurants near you, see their menus and ratings, and add what you want to your cart.",
  },
  {
    n: "02",
    title: "Confirm your order",
    text: "Drop a pin for your location and check out. You pay in cash when the food arrives.",
  },
  {
    n: "03",
    title: "Follow it to your door",
    text: "The restaurant prepares your food, a rider picks it up, and you watch them come on the map.",
  },
];

const STATUS = [
  { label: "Order confirmed", state: "done" },
  { label: "Being prepared", state: "done" },
  { label: "Rider on the way", state: "active" },
  { label: "Delivered", state: "todo" },
] as const;

const ROLES = [
  {
    href: "/signup",
    icon: "🍽️",
    title: "Hungry?",
    subtitle: "For customers",
    points: ["Restaurants near you", "Cash on delivery", "Live tracking", "Rewards and referrals"],
    tone: "from-orange-500 to-orange-600",
  },
  {
    href: "/signup",
    icon: "🛵",
    title: "Want to earn?",
    subtitle: "For riders",
    points: ["Choose when you're online", "Take ready orders nearby", "Earnings credited per delivery", "Request payouts anytime"],
    tone: "from-amber-500 to-orange-500",
  },
  {
    href: "/signup",
    icon: "🏪",
    title: "Run a kitchen?",
    subtitle: "For restaurants",
    points: ["Manage your menu and stock", "Confirm and prepare orders", "Set your hours and location", "See your sales at a glance"],
    tone: "from-rose-500 to-orange-600",
  },
];

function HeroOrderCard() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-orange-200/70 via-amber-100/50 to-transparent blur-2xl" aria-hidden />

      <div className="relative rounded-[2rem] bg-white p-5 shadow-2xl shadow-orange-900/10 ring-1 ring-gray-200">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-2xl" aria-hidden>
              🍲
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-gray-900">Hai Jebel Kitchen</p>
              <p className="text-xs text-gray-500">Open · 1.2 km away</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">12 min</span>
        </div>

        <div className="mt-5 space-y-2 rounded-2xl bg-gray-50 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-700">Kisra &amp; lentil stew</span>
            <span className="font-medium text-gray-900">$5.00</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-700">Grilled chicken</span>
            <span className="font-medium text-gray-900">$2.50</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-700">Delivery</span>
            <span className="font-medium text-gray-900">$1.90</span>
          </div>
          <div className="flex items-center justify-between border-t border-gray-200 pt-2 text-sm">
            <span className="font-semibold text-gray-900">Total</span>
            <span className="font-bold text-gray-900">$9.40</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>≈ SSP</span>
            <span>14,100</span>
          </div>
        </div>

        <ol className="mt-5 space-y-3">
          {STATUS.map((s) => (
            <li key={s.label} className="flex items-center gap-3">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  s.state === "done"
                    ? "bg-green-500 text-white"
                    : s.state === "active"
                      ? "bg-orange-600 text-white ring-4 ring-orange-100"
                      : "bg-gray-100 text-gray-400"
                }`}
                aria-hidden
              >
                {s.state === "done" ? "✓" : s.state === "active" ? "•" : ""}
              </span>
              <span className={s.state === "todo" ? "text-gray-400" : "font-medium text-gray-900"}>{s.label}</span>
            </li>
          ))}
        </ol>

        <div className="mt-5 flex items-center justify-between rounded-2xl bg-orange-600 p-4 text-white">
          <div>
            <p className="text-xs text-orange-100">Pay on arrival</p>
            <p className="font-bold">$9.40 cash</p>
          </div>
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">Track rider →</span>
        </div>
      </div>

      <div className="absolute -left-6 top-24 hidden items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-medium text-gray-800 shadow-lg ring-1 ring-gray-100 sm:flex">
        <span className="text-lg" aria-hidden>🛵</span> Rider 2 km away
      </div>
      <div className="absolute -right-6 bottom-24 hidden items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-medium text-gray-800 shadow-lg ring-1 ring-gray-100 sm:flex">
        <span className="text-lg" aria-hidden>💵</span> Cash on delivery
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="overflow-hidden bg-white">
      <LaunchRedirect />

      {/* Hero */}
      <section className="relative bg-gradient-to-b from-orange-50 via-white to-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-orange-200/40 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-amber-100/60 blur-3xl" aria-hidden />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-orange-700 shadow-sm ring-1 ring-orange-100">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" aria-hidden />
              Delivering across South Sudan
            </span>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight text-gray-900 md:text-6xl">
              Good food,
              <span className="block text-orange-600">delivered to your door.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
              Order from local restaurants, follow your rider on the map, and pay cash when your food arrives.
              Prices are shown in US dollars and South Sudanese pounds.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="rounded-xl bg-orange-600 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:-translate-y-0.5 hover:bg-orange-700"
              >
                Order food now
              </Link>
              <Link
                href="/signin"
                className="rounded-xl border border-gray-300 bg-white px-7 py-3.5 text-base font-semibold text-gray-800 transition hover:border-orange-400 hover:text-orange-700"
              >
                Sign in
              </Link>
            </div>
            <p className="mt-4 text-sm text-gray-500">Free to join · No card needed · Pay cash on delivery</p>
          </div>

          <HeroOrderCard />
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-gray-100 bg-white">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-8 md:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t.label} className="flex items-center justify-center gap-3 text-center text-sm font-medium text-gray-700 md:justify-start md:text-left">
              <span className="text-2xl" aria-hidden>{t.icon}</span>
              {t.label}
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-20 md:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-orange-600">How it works</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 md:text-4xl">Three steps from hungry to fed</h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="relative rounded-3xl bg-gray-50 p-8 ring-1 ring-gray-100 transition hover:-translate-y-1 hover:bg-white hover:shadow-xl hover:shadow-orange-900/5">
              <span className="text-5xl font-extrabold text-orange-200">{s.n}</span>
              <h3 className="mt-4 text-xl font-semibold text-gray-900">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-gray-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing transparency */}
      <section className="bg-gray-900 px-4 py-20 text-white md:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-orange-400">Simple pricing</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">No surprises at the door.</h2>
            <p className="mt-4 text-lg leading-relaxed text-gray-300">
              You see the food total and the delivery fee before you order. The fee is calculated from the distance
              to your location, and you pay the exact amount in cash.
            </p>
          </div>
          <div className="rounded-3xl bg-white/5 p-8 ring-1 ring-white/10">
            <div className="flex items-baseline justify-between border-b border-white/10 pb-4">
              <span className="text-gray-300">Delivery fee</span>
              <span className="text-2xl font-bold">$1.50 + $0.40 / km</span>
            </div>
            <p className="mt-4 text-sm text-gray-400">Minimum fee $1.50. Rounded to the cent.</p>
            <div className="mt-6 flex items-baseline justify-between">
              <span className="text-gray-300">Rates</span>
              <span className="font-semibold">Set by the platform in USD and SSP</span>
            </div>
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="mx-auto max-w-6xl px-4 py-20 md:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-orange-600">One app, three ways in</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 md:text-4xl">Built for everyone in the chain</h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.title} className="flex flex-col rounded-3xl bg-white p-8 shadow-sm ring-1 ring-gray-200 transition hover:-translate-y-1 hover:shadow-xl">
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${r.tone} text-2xl shadow-md`} aria-hidden>
                {r.icon}
              </div>
              <p className="mt-6 text-sm font-semibold text-orange-600">{r.subtitle}</p>
              <h3 className="mt-1 text-2xl font-bold text-gray-900">{r.title}</h3>
              <ul className="mt-5 flex-1 space-y-3">
                {r.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-gray-600">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">✓</span>
                    {p}
                  </li>
                ))}
              </ul>
              <Link href={r.href} className="mt-8 inline-flex items-center justify-center rounded-xl bg-gray-900 px-5 py-3 font-semibold text-white transition hover:bg-gray-700">
                Get started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-4 pb-20">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-r from-orange-600 to-amber-500 px-8 py-14 text-center text-white shadow-2xl shadow-orange-600/30 md:px-16">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Hungry? Your next meal is a few taps away.</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-orange-50">
            Create a free account and place your first order in minutes.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="rounded-xl bg-white px-7 py-3.5 font-semibold text-orange-700 shadow-lg transition hover:-translate-y-0.5">
              Create an account
            </Link>
            <Link href="/signin" className="rounded-xl border border-white/60 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10">
              I already have one
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm leading-relaxed text-gray-600">
              Food delivery across South Sudan. Order from local restaurants and pay cash when it arrives.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-gray-900">Get started</p>
            <ul className="mt-4 space-y-3 text-gray-600">
              <li><Link href="/signup" className="hover:text-orange-600">Create an account</Link></li>
              <li><Link href="/signin" className="hover:text-orange-600">Sign in</Link></li>
              <li><Link href="/forgot-password" className="hover:text-orange-600">Forgot password</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-gray-900">Join as</p>
            <ul className="mt-4 space-y-3 text-gray-600">
              <li><Link href="/signup" className="hover:text-orange-600">Customer</Link></li>
              <li><Link href="/signup" className="hover:text-orange-600">Rider</Link></li>
              <li><Link href="/signup" className="hover:text-orange-600">Restaurant</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-gray-100">
          <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-gray-500">
            © {new Date().getFullYear()} Gozaride. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
