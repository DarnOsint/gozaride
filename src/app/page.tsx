import Link from "next/link";
import { Space_Grotesk } from "next/font/google";
import { LaunchRedirect } from "@/components/LaunchRedirect";
import { Logo } from "@/components/Logo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { deliveryFeeUsd } from "@/lib/orderTransitions";

const display = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], display: "swap" });

export const metadata = {
  title: "Gozaride - Food delivery across South Sudan",
  description:
    "Order from local restaurants and pay cash on delivery. Live tracking, prices in USD and SSP, and riders you can rate.",
};

const MARQUEE: { icon: IconName; label: string }[] = [
  { icon: "cash", label: "Cash on delivery" },
  { icon: "map", label: "Live rider tracking" },
  { icon: "wallet", label: "Prices in USD & SSP" },
  { icon: "star", label: "Rate riders & restaurants" },
  { icon: "gift", label: "Rewards & referrals" },
  { icon: "bell", label: "Order alerts on your phone" },
];

const STEPS = [
  { n: "01", icon: "store" as IconName, title: "Pick a restaurant", text: "Browse open kitchens near you, check menus and ratings, fill your cart." },
  { n: "02", icon: "pin" as IconName, title: "Drop a pin", text: "Confirm where you are and see the exact total, delivery included." },
  { n: "03", icon: "bike" as IconName, title: "Watch it arrive", text: "Follow your rider on the map and pay cash at the door." },
];

const FEE_EXAMPLES = [1, 3, 5].map((km) => ({ km, fee: deliveryFeeUsd(km) }));

const ROLES: { icon: IconName; who: string; title: string; points: string[]; cta: string }[] = [
  {
    icon: "food",
    who: "Customers",
    title: "Eat well, pay at the door.",
    points: ["Restaurants near you", "Live tracking", "Rewards and referrals"],
    cta: "Start ordering",
  },
  {
    icon: "bike",
    who: "Riders",
    title: "Ride when it suits you.",
    points: ["Go online on your schedule", "Ready orders nearby", "Earnings per delivery"],
    cta: "Become a rider",
  },
  {
    icon: "store",
    who: "Restaurants",
    title: "Reach more hungry people.",
    points: ["Manage menu and stock", "Confirm and prepare orders", "Sales at a glance"],
    cta: "List your kitchen",
  },
];

// One path drives both the drawn route and the rider's motion along it.
const ROUTE = "M40 250 C 90 250 100 190 150 180 S 220 120 250 70";

function PhoneMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[22rem]">
      <div className="absolute -inset-10 rounded-full bg-orange-500/30 blur-[90px]" aria-hidden />

      <div className="relative rounded-[2.75rem] border border-white/10 bg-neutral-900 p-2.5 shadow-2xl shadow-black/60">
        <div className="overflow-hidden rounded-[2.25rem] bg-neutral-950">
          {/* Map */}
          <div className="relative h-72 overflow-hidden bg-[radial-gradient(circle_at_30%_20%,#27272a_0,#0a0a0a_70%)]">
            <div
              className="absolute inset-0 opacity-40 [background-image:linear-gradient(#ffffff10_1px,transparent_1px),linear-gradient(90deg,#ffffff10_1px,transparent_1px)] [background-size:28px_28px]"
              aria-hidden
            />
            <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" aria-hidden>
              <defs>
                <linearGradient id="gz-route" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0" stopColor="#fdba74" />
                  <stop offset="1" stopColor="#ea580c" />
                </linearGradient>
              </defs>
              <path id="gz-route-path" d={ROUTE} fill="none" stroke="#ffffff14" strokeWidth="14" strokeLinecap="round" />
              <path d={ROUTE} fill="none" stroke="url(#gz-route)" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 8" className="animate-route-dash" />
              <circle cx="250" cy="70" r="16" fill="#ea580c" opacity="0.25" className="animate-ping-slow [transform-box:fill-box] [transform-origin:center]" />
              <circle cx="250" cy="70" r="7" fill="#fff" stroke="#ea580c" strokeWidth="4" />
              <circle cx="40" cy="250" r="6" fill="#a3e635" />
              {/* SMIL ignores prefers-reduced-motion, so swap in a parked rider instead. */}
              <g className="hidden text-white motion-reduce:inline" transform="translate(150 180)">
                <circle r="15" fill="#f97316" />
                <svg x="-9" y="-9" width="18" height="18">
                  <Icon name="bike" />
                </svg>
              </g>
              <g className="text-white motion-reduce:hidden">
                <animateMotion dur="9s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.85;1" calcMode="linear">
                  <mpath href="#gz-route-path" />
                </animateMotion>
                <circle r="22" fill="#ea580c" opacity="0.25" />
                <circle r="15" fill="#f97316" />
                <svg x="-9" y="-9" width="18" height="18">
                  <Icon name="bike" />
                </svg>
              </g>
            </svg>
            <span className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white/80 backdrop-blur">
              Live · Hai Jebel → Munuki
            </span>
          </div>

          {/* Sheet */}
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-white/50">Arriving in</p>
                <p className={`${display.className} text-3xl font-bold text-white`}>12 min</p>
              </div>
              <span className="rounded-full bg-lime-400/15 px-3 py-1 text-xs font-semibold text-lime-300">On the way</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-orange-400 to-orange-600" />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
              <div>
                <p className="text-xs text-white/50">Pay on arrival</p>
                <p className="font-semibold text-white">$9.40 cash</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-white/50">≈ SSP</p>
                <p className="font-semibold text-white">14,100</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -left-10 top-20 hidden animate-float items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-3.5 py-2.5 text-sm text-white shadow-xl backdrop-blur-md sm:flex">
        <Icon name="star" className="h-4 w-4 text-amber-300" /> 4.9 rider rating
      </div>
      <div className="absolute -right-8 top-48 hidden animate-float items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-3.5 py-2.5 text-sm text-white shadow-xl backdrop-blur-md [animation-delay:-3s] sm:flex">
        <Icon name="cash" className="h-4 w-4 text-lime-300" /> No card needed
      </div>
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
      <span className="h-px w-6 bg-orange-500" aria-hidden />
      {children}
    </p>
  );
}

export default function HomePage() {
  return (
    <div className="overflow-hidden bg-neutral-950 text-white">
      <LaunchRedirect />

      {/* Hero */}
      <section className="relative isolate">
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
          <div className="absolute -top-40 left-1/2 h-[40rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(234,88,12,0.35),transparent)]" />
          <div className="absolute inset-0 [background-image:radial-gradient(#ffffff14_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-16 px-4 pb-24 pt-16 md:grid-cols-[1.15fr_1fr] md:pb-32 md:pt-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-sm text-white/80 backdrop-blur">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-lime-400" />
              </span>
              Now delivering across South Sudan
            </span>

            <h1 className={`${display.className} mt-7 text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl`}>
              Local food.
              <span className="block bg-gradient-to-r from-orange-300 via-orange-500 to-amber-400 bg-clip-text text-transparent">
                Live to your door.
              </span>
            </h1>

            <p className="mt-7 max-w-lg text-lg leading-relaxed text-white/60">
              Order from restaurants near you, watch your rider on the map, and pay cash when it arrives. Every price in
              US dollars and South Sudanese pounds.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="group inline-flex items-center gap-2 rounded-full bg-orange-600 px-7 py-3.5 font-semibold text-white shadow-[0_0_40px_-8px_rgba(234,88,12,0.8)] transition hover:bg-orange-500"
              >
                Order food now
                <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </Link>
              <Link
                href="/signin"
                className="rounded-full border border-white/15 px-7 py-3.5 font-semibold text-white/90 transition hover:border-white/40 hover:bg-white/5"
              >
                Sign in
              </Link>
            </div>

            <dl className="mt-12 grid max-w-md grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-6">
              {[
                ["$0", "to join"],
                ["2", "currencies"],
                ["Cash", "on delivery"],
              ].map(([value, label]) => (
                <div key={label} className="px-4 first:pl-0">
                  <dt className="sr-only">{label}</dt>
                  <dd className={`${display.className} text-2xl font-bold`}>{value}</dd>
                  <dd className="mt-1 text-xs uppercase tracking-wider text-white/40">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <PhoneMockup />
        </div>
      </section>

      {/* Marquee */}
      <section className="border-y border-white/10 bg-white/[0.02] py-5" aria-label="Highlights">
        <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
          {[0, 1].map((copy) => (
            <ul key={copy} className="flex shrink-0 animate-marquee items-center gap-12 pr-12" aria-hidden={copy === 1}>
              {MARQUEE.map((m) => (
                <li key={m.label} className="flex items-center gap-3 whitespace-nowrap text-sm font-medium text-white/70">
                  <Icon name={m.icon} className="h-5 w-5 text-orange-500" />
                  {m.label}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      {/* Bento features */}
      <section className="mx-auto max-w-6xl px-4 py-24 md:py-32">
        <Eyebrow>Why Gozaride</Eyebrow>
        <h2 className={`${display.className} mt-4 max-w-2xl text-4xl font-bold tracking-tight md:text-5xl`}>
          Built for how people actually order here.
        </h2>

        <div className="mt-14 grid auto-rows-[minmax(13rem,auto)] gap-4 md:grid-cols-3">
          <article className="group relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-orange-600 to-orange-800 p-8 md:col-span-2 md:row-span-2">
            <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full border-[40px] border-white/10 transition duration-700 group-hover:scale-110" aria-hidden />
            <div className="absolute -bottom-10 -right-10 h-48 w-48 rounded-full border-[24px] border-white/10" aria-hidden />
            <Icon name="map" className="h-8 w-8" />
            <h3 className={`${display.className} mt-6 max-w-md text-3xl font-bold md:text-4xl`}>See your rider on the map, every metre of the way.</h3>
            <p className="mt-4 max-w-md text-orange-100">
              From the kitchen to your door, your order moves through confirmed, preparing, on the way and delivered,
              and you get a notification at every step.
            </p>
            <ol className="mt-10 flex max-w-md flex-wrap gap-2 text-sm">
              {["Confirmed", "Preparing", "On the way", "Delivered"].map((s, i) => (
                <li key={s} className={`rounded-full px-3.5 py-1.5 ${i < 3 ? "bg-white text-orange-700" : "bg-white/15 text-white"} font-medium`}>
                  {s}
                </li>
              ))}
            </ol>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 transition hover:border-white/20 hover:bg-white/[0.05]">
            <Icon name="cash" className="h-7 w-7 text-lime-300" />
            <h3 className="mt-5 text-xl font-semibold">Cash on delivery</h3>
            <p className="mt-2 text-white/55">No card, no mobile wallet. Pay the exact total when your food arrives.</p>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 transition hover:border-white/20 hover:bg-white/[0.05]">
            <Icon name="wallet" className="h-7 w-7 text-amber-300" />
            <h3 className="mt-5 text-xl font-semibold">USD &amp; SSP, side by side</h3>
            <p className="mt-2 text-white/55">Every price shows in both currencies at the platform rate, so the total is never a guess.</p>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 transition hover:border-white/20 hover:bg-white/[0.05]">
            <Icon name="star" className="h-7 w-7 text-orange-400" />
            <h3 className="mt-5 text-xl font-semibold">Ratings that matter</h3>
            <p className="mt-2 text-white/55">Rate every rider and restaurant. Good service rises to the top.</p>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 transition hover:border-white/20 hover:bg-white/[0.05]">
            <Icon name="gift" className="h-7 w-7 text-pink-300" />
            <h3 className="mt-5 text-xl font-semibold">Rewards &amp; referrals</h3>
            <p className="mt-2 text-white/55">Earn points as you order and when friends join with your link.</p>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 transition hover:border-white/20 hover:bg-white/[0.05]">
            <Icon name="bell" className="h-7 w-7 text-sky-300" />
            <h3 className="mt-5 text-xl font-semibold">Install it like an app</h3>
            <p className="mt-2 text-white/55">Add Gozaride to your home screen and get push alerts for every order.</p>
          </article>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-white/10 bg-gradient-to-b from-white/[0.02] to-transparent">
        <div className="mx-auto max-w-6xl px-4 py-24 md:py-32">
          <Eyebrow>How it works</Eyebrow>
          <h2 className={`${display.className} mt-4 text-4xl font-bold tracking-tight md:text-5xl`}>Hungry to fed in three steps.</h2>

          <div className="relative mt-16">
          <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-orange-500 via-orange-500/40 to-transparent md:block" aria-hidden />
          <ol className="relative grid gap-10 md:grid-cols-3 md:gap-6">
            {STEPS.map((s) => (
              <li key={s.n} className="relative">
                <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-orange-500/40 bg-neutral-950 text-orange-400 shadow-[0_0_30px_-6px_rgba(234,88,12,0.6)]">
                  <Icon name={s.icon} className="h-6 w-6" />
                </div>
                <p className="mt-6 font-mono text-sm text-white/40">{s.n}</p>
                <h3 className="mt-1 text-2xl font-semibold">{s.title}</h3>
                <p className="mt-3 max-w-xs leading-relaxed text-white/55">{s.text}</p>
              </li>
            ))}
          </ol>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-6xl px-4 py-24 md:py-32">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <Eyebrow>Simple pricing</Eyebrow>
            <h2 className={`${display.className} mt-4 text-4xl font-bold tracking-tight md:text-5xl`}>No surprises at the door.</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-white/60">
              The delivery fee is based on distance and shown before you order. You pay exactly that amount, in cash.
            </p>
            <p className={`${display.className} mt-8 text-2xl font-bold`}>
              $1.50 <span className="text-white/40">+</span> $0.40<span className="text-base font-medium text-white/50"> / km</span>
            </p>
            <p className="mt-1 text-sm text-white/40">Minimum fee $1.50, rounded to the cent.</p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-3">
            {FEE_EXAMPLES.map(({ km, fee }) => (
              <div key={km} className="flex items-center gap-5 rounded-2xl p-5 transition hover:bg-white/[0.04]">
                <span className="w-16 font-mono text-sm text-white/50">{km} km</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-orange-400 to-orange-600" style={{ width: `${(fee / FEE_EXAMPLES[FEE_EXAMPLES.length - 1].fee) * 100}%` }} />
                </div>
                <span className={`${display.className} w-16 text-right text-xl font-bold`}>${fee.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="mx-auto max-w-6xl px-4 pb-24 md:pb-32">
        <Eyebrow>One platform, three ways in</Eyebrow>
        <h2 className={`${display.className} mt-4 text-4xl font-bold tracking-tight md:text-5xl`}>Built for everyone in the chain.</h2>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {ROLES.map((r) => (
            <Link
              key={r.who}
              href="/signup"
              className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-8 transition hover:-translate-y-1 hover:border-orange-500/50"
            >
              <div className="absolute -right-20 -top-20 h-48 w-48 rounded-full bg-orange-500/0 blur-3xl transition duration-500 group-hover:bg-orange-500/30" aria-hidden />
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-orange-400">
                <Icon name={r.icon} className="h-6 w-6" />
              </div>
              <p className="mt-8 text-sm font-medium text-orange-400">{r.who}</p>
              <h3 className={`${display.className} mt-1 text-2xl font-bold`}>{r.title}</h3>
              <ul className="mt-6 flex-1 space-y-3">
                {r.points.map((p) => (
                  <li key={p} className="flex items-center gap-3 text-white/60">
                    <Icon name="check" className="h-4 w-4 shrink-0 text-orange-500" />
                    {p}
                  </li>
                ))}
              </ul>
              <span className="mt-8 inline-flex items-center gap-2 font-semibold text-white">
                {r.cta}
                <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-4 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] border border-white/10 bg-gradient-to-br from-orange-600 via-orange-600 to-amber-500 px-8 py-20 text-center md:px-16">
          <div className="absolute inset-0 [background-image:radial-gradient(#ffffff26_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse,black,transparent_75%)]" aria-hidden />
          <h2 className={`${display.className} relative mx-auto max-w-3xl text-4xl font-bold tracking-tight md:text-6xl`}>
            Your next meal is a few taps away.
          </h2>
          <p className="relative mx-auto mt-5 max-w-xl text-lg text-orange-50">Create a free account and place your first order in minutes.</p>
          <div className="relative mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="rounded-full bg-neutral-950 px-8 py-4 font-semibold text-white transition hover:bg-neutral-800">
              Create an account
            </Link>
            <Link href="/signin" className="rounded-full border border-white/50 px-8 py-4 font-semibold text-white transition hover:bg-white/10">
              I already have one
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo light />
            <p className="mt-4 max-w-sm leading-relaxed text-white/50">
              Food delivery across South Sudan. Order from local restaurants and pay cash when it arrives.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Get started</p>
            <ul className="mt-4 space-y-3 text-white/70">
              <li><Link href="/signup" className="hover:text-orange-400">Create an account</Link></li>
              <li><Link href="/signin" className="hover:text-orange-400">Sign in</Link></li>
              <li><Link href="/forgot-password" className="hover:text-orange-400">Forgot password</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Join as</p>
            <ul className="mt-4 space-y-3 text-white/70">
              <li><Link href="/signup" className="hover:text-orange-400">Customer</Link></li>
              <li><Link href="/signup" className="hover:text-orange-400">Rider</Link></li>
              <li><Link href="/signup" className="hover:text-orange-400">Restaurant</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-white/40">© {new Date().getFullYear()} Gozaride. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
