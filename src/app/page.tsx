import Link from "next/link";
import { LaunchRedirect } from "@/components/LaunchRedirect";

export const metadata = { title: "Gozaride — Food delivery in South Sudan" };

const STEPS = [
  { icon: "🍽️", name: "Choose a restaurant", text: "Browse local restaurants and build your order from their menu." },
  { icon: "🛵", name: "A rider brings it", text: "A nearby rider picks up your order and tracks it live on the map." },
  { icon: "💵", name: "Pay in cash", text: "Pay the rider when your food arrives. No card or mobile money needed." },
];

export default function HomePage() {
  return (
    <div>
      <LaunchRedirect />
      <section className="bg-gradient-to-b from-orange-50 to-white px-4 py-20 text-center">
        <h1 className="mx-auto max-w-3xl text-5xl font-bold tracking-tight md:text-6xl">
          Good food. <span className="text-orange-600">Delivered.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">
          Order from restaurants across South Sudan and pay cash on delivery.
          Prices are shown in US dollars and South Sudanese pounds.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup" className="rounded-xl bg-orange-600 px-6 py-3 font-medium text-white hover:bg-orange-700">
            Get started
          </Link>
          <Link href="/signin" className="rounded-xl border border-orange-600 px-6 py-3 font-medium text-orange-600 hover:bg-orange-50">
            Sign in
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-16 sm:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.name} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
            <div className="text-4xl">{s.icon}</div>
            <h2 className="mt-3 text-xl font-semibold">{s.name}</h2>
            <p className="mt-2 text-gray-600">{s.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
