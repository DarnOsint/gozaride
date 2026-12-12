"use client";

import { useEffect, useMemo, useState } from "react";
import { MapView, type MapMarker } from "@/components/MapView";
import { Icon } from "@/components/ui/Icon";
import { api, money, ssp } from "@/lib/client";
import { deliveryFeeUsd, distanceKm } from "@/lib/orderTransitions";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, ErrorNote, INPUT, SearchInput, Segments, Spinner, errorText } from "@/components/app/ui";
import { loadCart, saveCart } from "./cart";

// Juba, South Sudan: default map centre.
const JUBA = { lat: 4.8594, lng: 31.5713 };

type Restaurant = {
  id: string;
  restaurant_name: string;
  address: string | null;
  is_open: boolean;
  rating_avg: number;
  rating_count: number;
  menu_count: number;
};

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price_usd: number;
  price_ssp: number;
  category: string;
  image_url: string | null;
  stock_quantity: number;
};

type Detail = {
  restaurant: Restaurant & { latitude: number | null; longitude: number | null };
  menu_items: MenuItem[];
};

type Drop = { lat: number; lng: number };

export function OrderFoodTab({
  token,
  toast,
  onOrderPlaced,
}: {
  token: string;
  toast: ToastFn;
  onOrderPlaced: (orderId: string) => void;
}) {
  const [restaurants, setRestaurants] = useState<Restaurant[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkout, setCheckout] = useState(false);
  const [rate, setRate] = useState<number | null>(null);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [drop, setDrop] = useState<Drop | null>(null);
  const [picking, setPicking] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "open">("all");

  // Reopen a cart left in progress (or prepared by "Reorder" on My orders).
  useEffect(() => {
    const saved = loadCart();
    if (saved) openRestaurant(saved.restaurantId, saved.items);
    // Runs once on mount; openRestaurant is stable for this purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!detail) return;
    saveCart(Object.keys(cart).length ? { restaurantId: detail.restaurant.id, items: cart } : null);
  }, [cart, detail]);

  useEffect(() => {
    api<{ restaurants: Restaurant[] }>("/api/restaurants", { token })
      .then((d) => setRestaurants(d.restaurants))
      .catch((e) => setListError(errorText(e)));
    api<{ ssp_per_usd: number }>("/api/rates", {})
      .then((r) => setRate(r.ssp_per_usd))
      .catch(() => setRate(null));
  }, [token]);

  async function openRestaurant(id: string, initial: Record<string, number> = {}) {
    setOpening(id);
    try {
      const data = await api<Detail>(`/api/restaurants/${id}`, { token });
      // Keep only items that are still on the menu, capped at current stock.
      const restored: Record<string, number> = {};
      for (const item of data.menu_items) {
        const qty = Math.min(initial[item.id] ?? 0, item.stock_quantity, 100);
        if (qty > 0) restored[item.id] = qty;
      }
      setDetail(data);
      setCart(restored);
      const dropped = Object.keys(initial).length - Object.keys(restored).length;
      const reduced = Object.keys(restored).some((id) => restored[id] < initial[id]);
      if (dropped > 0) {
        toast(`${dropped} item${dropped === 1 ? " is" : "s are"} no longer available and ${dropped === 1 ? "was" : "were"} left out`, "error");
      } else if (reduced) {
        toast("Some quantities were lowered to what the restaurant has in stock", "error");
      }
    } catch (e) {
      saveCart(null);
      toast(errorText(e), "error");
    } finally {
      setOpening(null);
    }
  }

  function setQty(item: MenuItem, qty: number) {
    const max = Math.min(item.stock_quantity, 100);
    const next = Math.max(0, Math.min(qty, max));
    setCart((c) => {
      const copy = { ...c };
      if (next === 0) delete copy[item.id];
      else copy[item.id] = next;
      return copy;
    });
  }

  const lines = useMemo(
    () => (detail ? detail.menu_items.filter((m) => cart[m.id]).map((m) => ({ item: m, qty: cart[m.id] })) : []),
    [cart, detail],
  );
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + Math.round(l.item.price_usd * l.qty * 100) / 100, 0);

  const restLat = detail?.restaurant.latitude ?? null;
  const restLng = detail?.restaurant.longitude ?? null;
  const fee =
    drop && restLat !== null && restLng !== null
      ? deliveryFeeUsd(distanceKm({ lat: restLat, lng: restLng }, { lat: drop.lat, lng: drop.lng }))
      : null;
  const total = subtotal + (fee ?? 0);

  function locate() {
    if (!navigator.geolocation) {
      toast("Your browser cannot share location. Tap the map instead.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDrop({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPicking(false);
      },
      () => toast("Location permission was denied. Tap the map instead.", "error"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function placeOrder() {
    if (!detail || lines.length === 0) return;
    if (address.trim().length < 5) return setFormError("Enter a delivery address (at least 5 characters)");
    if (!drop) return setFormError("Set your drop-off on the map or use your location");
    setBusy(true);
    setFormError(null);
    try {
      const data = await api<{ order: { id: string } }>("/api/orders", {
        token,
        body: {
          restaurant_id: detail.restaurant.id,
          items: lines.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty })),
          delivery_address: address.trim(),
          delivery_lat: drop.lat,
          delivery_lng: drop.lng,
          notes: notes.trim() || undefined,
        },
      });
      setCart({});
      saveCart(null);
      setDetail(null);
      setCheckout(false);
      setAddress("");
      setNotes("");
      setDrop(null);
      toast("Order placed. Pay the rider in cash when it arrives.");
      onOrderPlaced(data.order.id);
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  // Checkout: full-screen step with delivery details and the drop-off map.
  if (detail && checkout) {
    const markers: MapMarker[] = [];
    if (restLat !== null && restLng !== null) {
      markers.push({ lat: restLat, lng: restLng, kind: "restaurant", label: detail.restaurant.restaurant_name });
    }
    if (drop) markers.push({ ...drop, kind: "destination", label: "Drop-off" });

    return (
      <div className="space-y-5">
        <button type="button" onClick={() => setCheckout(false)} className="inline-flex items-center gap-1 text-sm font-semibold text-orange-400">
          <Icon name="chevron" className="h-4 w-4 rotate-180" />
          Back to menu
        </button>

        <Card className="space-y-2">
          <p className="font-bold text-white">{detail.restaurant.restaurant_name}</p>
          {lines.map((l) => (
            <div key={l.item.id} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-white/75">
                {l.qty} × {l.item.name}
              </span>
              <span className="shrink-0 font-medium">{money(l.item.price_usd * l.qty)}</span>
            </div>
          ))}
        </Card>

        <div className="space-y-3">
          <div>
            <label htmlFor="address" className="mb-1.5 block text-sm font-medium text-white/75">
              Delivery address
            </label>
            <input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, area, landmark"
              className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-white/75">
              Notes for the rider (optional)
            </label>
            <input id="notes" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className={INPUT} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-white/75">Drop-off location</p>
            <button type="button" onClick={locate} className={BTN.small + " text-orange-400 hover:bg-orange-500/10"}>
              <Icon name="pin" className="h-4 w-4" />
              Use my location
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPicking((p) => !p)}
            className={`w-full rounded-xl px-3 py-2 text-left text-sm transition ${
              picking ? "bg-orange-600 font-semibold text-white" : "bg-neutral-900 text-white/60 ring-1 ring-white/10"
            }`}
          >
            {picking ? "Tap the map where you want delivery" : "Or tap here, then pick a spot on the map"}
          </button>
          <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
            <MapView
              center={drop ?? (restLat !== null && restLng !== null ? { lat: restLat, lng: restLng } : JUBA)}
              zoom={14}
              markers={markers}
              onPick={picking ? (p) => {
                setDrop(p);
                setPicking(false);
              } : undefined}
              className="h-56 w-full"
            />
          </div>
          <p className="text-xs text-white/50">{drop ? "Drop-off set." : "No drop-off yet."}</p>
        </div>

        <Card className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-white/60">Subtotal</span>
            <span className="font-medium">{money(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Delivery fee</span>
            <span className="font-medium">{fee === null ? "Set drop-off" : money(fee)}</span>
          </div>
          <div className="flex justify-between border-t border-white/5 pt-2 text-base">
            <span className="font-bold">Total</span>
            <span className="font-bold">{money(total)}</span>
          </div>
          {rate !== null && <p className="text-right text-xs text-white/50">≈ {ssp(total * rate)}</p>}
        </Card>

        {formError && <ErrorNote message={formError} />}

        <button type="button" onClick={placeOrder} disabled={busy || rate === null} className={`${BTN.primary} w-full py-3.5`}>
          {rate === null ? "Ordering unavailable right now" : busy ? "Placing order…" : "Place cash-on-delivery order"}
        </button>
        <p className="text-center text-xs text-white/50">You pay the rider in cash when your food arrives.</p>
      </div>
    );
  }

  // Menu for one restaurant, with a cart bar that sits above the tab bar.
  if (detail) {
    const groups = new Map<string, MenuItem[]>();
    for (const item of detail.menu_items) {
      groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
    }

    return (
      <div className="space-y-5 pb-20">
        <button
          type="button"
          onClick={() => setDetail(null)}
          className="inline-flex items-center gap-1 text-sm font-semibold text-orange-400"
        >
          <Icon name="chevron" className="h-4 w-4 rotate-180" />
          All restaurants
        </button>

        <div>
          <h2 className="font-display tracking-tight text-xl font-bold text-white">{detail.restaurant.restaurant_name}</h2>
          <p className="mt-0.5 text-sm text-white/50">
            {detail.restaurant.address ?? "Address not set"}
            {detail.restaurant.rating_count > 0 &&
              ` · ${detail.restaurant.rating_avg.toFixed(1)} ★ (${detail.restaurant.rating_count})`}
          </p>
        </div>

        {!detail.restaurant.is_open && (
          <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-300">This restaurant is closed right now.</p>
        )}

        {groups.size > 1 && (
          <nav aria-label="Menu sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {[...groups.keys()].map((category) => (
              <a
                key={category}
                href={`#menu-${category}`}
                className="shrink-0 rounded-full bg-white/[0.06] px-3.5 py-2 text-sm font-semibold capitalize text-white/75 ring-1 ring-white/10 hover:bg-white/10"
              >
                {category}
              </a>
            ))}
          </nav>
        )}

        {detail.menu_items.length === 0 ? (
          <Empty icon="menu" title="No menu items yet" text="This restaurant has not published a menu." />
        ) : (
          [...groups.entries()].map(([category, items]) => (
            <section key={category} id={`menu-${category}`} className="scroll-mt-20 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/50">{category}</h3>
              {items.map((item) => {
                const qty = cart[item.id] ?? 0;
                const canAdd = detail.restaurant.is_open && qty < item.stock_quantity && qty < 100;
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/10">
                    {item.image_url && (
                      // Restaurant-supplied URLs from any host, so next/image's allowlist does not apply.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt=""
                        loading="lazy"
                        className="h-16 w-16 shrink-0 rounded-xl bg-white/5 object-cover"
                        onError={(e) => (e.currentTarget.style.display = "none")}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-white">{item.name}</p>
                      {item.description && <p className="mt-0.5 line-clamp-2 text-xs text-white/50">{item.description}</p>}
                      <p className="mt-1 text-sm">
                        <span className="font-semibold">{money(item.price_usd)}</span>
                        <span className="text-white/50"> · {ssp(item.price_ssp)}</span>
                      </p>
                      {item.stock_quantity === 0 && <p className="text-xs font-medium text-red-400">Sold out</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQty(item, qty - 1)}
                        disabled={qty === 0}
                        aria-label={`Remove one ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/75 disabled:opacity-40"
                      >
                        <Icon name="minus" className="h-4 w-4" />
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(item, qty + 1)}
                        disabled={!canAdd}
                        aria-label={`Add one ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-600 text-white disabled:opacity-40"
                      >
                        <Icon name="plus" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          ))
        )}

        {count > 0 && (
          <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg px-4">
            <button
              type="button"
              onClick={() => setCheckout(true)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl bg-orange-600 px-5 py-3.5 text-white shadow-[0_10px_40px_-10px_rgba(234,88,12,0.8)] transition hover:bg-orange-500"
            >
              <span className="text-sm font-semibold">
                {count} item{count === 1 ? "" : "s"} · {money(subtotal)}
              </span>
              <span className="flex items-center gap-1 text-sm font-bold">
                Checkout
                <Icon name="chevron" className="h-4 w-4" />
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // Restaurant list.
  if (listError) return <ErrorNote message={listError} />;
  if (restaurants === null) return <Spinner label="Finding restaurants" />;
  if (restaurants.length === 0) {
    return <Empty icon="store" title="No restaurants yet" text="Restaurants will appear here as soon as they join Gozaride." />;
  }

  const term = search.trim().toLowerCase();
  const shown = restaurants
    .filter((r) => filter === "all" || r.is_open)
    .filter((r) => !term || r.restaurant_name.toLowerCase().includes(term) || (r.address ?? "").toLowerCase().includes(term))
    .sort((x, y) => Number(y.is_open) - Number(x.is_open) || y.rating_avg - x.rating_avg);
  const openCount = restaurants.filter((r) => r.is_open).length;

  return (
    <div className="space-y-4">
      {rate === null && (
        <ErrorNote message="Ordering is paused until an admin sets today's exchange rate." />
      )}
      <div>
        <p className="font-display text-2xl font-bold tracking-tight text-white">What are you craving?</p>
        <p className="mt-1 text-sm text-white/50">Order from local kitchens and pay cash on delivery.</p>
      </div>
      <SearchInput value={search} onChange={setSearch} placeholder="Search restaurants or areas" />
      <Segments
        label="Filter restaurants"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "all", label: "All", count: restaurants.length },
          { id: "open", label: "Open now", count: openCount },
        ]}
      />
      {shown.length === 0 && (
        <Empty icon="store" title="No matches" text={term ? `Nothing matches "${search.trim()}".` : "No restaurants are open right now."} />
      )}
      {shown.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => openRestaurant(r.id)}
          disabled={opening !== null}
          className="flex w-full items-center gap-3.5 rounded-2xl bg-white/[0.04] p-4 text-left ring-1 ring-white/10 transition hover:bg-white/[0.06] active:scale-[0.99] disabled:opacity-60"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-400">
            <Icon name="store" className="h-7 w-7" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate font-bold text-white">{r.restaurant_name}</span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  r.is_open ? "bg-green-500/10 text-green-400" : "bg-white/[0.07] text-white/50"
                }`}
              >
                {r.is_open ? "Open" : "Closed"}
              </span>
            </span>
            <span className="mt-0.5 block truncate text-sm text-white/50">{r.address ?? "Address not set"}</span>
            <span className="mt-1.5 block text-xs text-white/50">
              {r.menu_count} items{r.rating_count > 0 ? ` · ${r.rating_avg.toFixed(1)} ★` : ""}
            </span>
          </span>
          <Icon name="chevron" className="h-5 w-5 shrink-0 text-white/25" />
        </button>
      ))}
    </div>
  );
}
