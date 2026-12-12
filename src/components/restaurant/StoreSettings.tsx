"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, ErrorNote, INPUT, Section, Spinner, errorText } from "@/components/app/ui";
import { MapView } from "@/components/MapView";
import { Icon } from "@/components/ui/Icon";

// Juba, South Sudan: default map centre before a location is set.
const JUBA = { lat: 4.8594, lng: 31.5713 };

type Profile = {
  restaurant_name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  is_open: boolean;
};

/** Restaurant details shown inside the Profile tab: name, address, location and opening switch. */
export function StoreSettings({ token, toast }: { token: string; toast: ToastFn }) {
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ profile: Profile | null }>("/api/restaurant/profile", { token })
      .then((d) => {
        const p = d.profile;
        if (p) {
          setName(p.restaurant_name);
          setAddress(p.address ?? "");
          setLat(p.latitude?.toString() ?? "");
          setLng(p.longitude?.toString() ?? "");
          setIsOpen(p.is_open);
        }
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoaded(true));
  }, [token]);

  function locate() {
    if (!navigator.geolocation) return toast("Your browser cannot share location", "error");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => toast("Location permission was denied", "error"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (name.trim().length < 2) return setError("Enter the restaurant name");
    if (!lat || !lng || Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return setError("Tap the map to set where riders collect orders");
    }
    setBusy(true);
    setError(null);
    try {
      await api("/api/restaurant/profile", {
        token,
        method: "PUT",
        body: {
          restaurant_name: name.trim(),
          address: address.trim() || undefined,
          latitude,
          longitude,
          is_open: isOpen,
        },
      });
      toast("Restaurant details saved");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const hasPoint = lat !== "" && lng !== "" && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));

  return (
    <Section title="Your restaurant">
      <Card>
        {!loaded ? (
          <Spinner />
        ) : (
          <form onSubmit={save} className="space-y-4">
            <div>
              <label htmlFor="store-name" className="mb-1.5 block text-sm font-medium text-white/75">Restaurant name</label>
              <input id="store-name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
            </div>
            <div>
              <label htmlFor="store-address" className="mb-1.5 block text-sm font-medium text-white/75">Address</label>
              <input id="store-address" value={address} onChange={(e) => setAddress(e.target.value)} className={INPUT} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-white/75">Pickup location</p>
                <button type="button" onClick={locate} className={BTN.small + " text-orange-400 hover:bg-orange-500/10"}>
                  <Icon name="pin" className="h-4 w-4" />
                  Use my location
                </button>
              </div>
              <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
                <MapView
                  center={hasPoint ? { lat: Number(lat), lng: Number(lng) } : JUBA}
                  zoom={hasPoint ? 16 : 13}
                  markers={hasPoint ? [{ lat: Number(lat), lng: Number(lng), kind: "restaurant", label: name || "Your restaurant" }] : []}
                  onPick={(p) => {
                    setLat(p.lat.toFixed(6));
                    setLng(p.lng.toFixed(6));
                  }}
                  className="h-52 w-full"
                />
              </div>
              <p className="text-xs text-white/45">
                {hasPoint ? "Tap the map to move your pin. Riders are guided here for pickup." : "Tap the map where riders should collect orders."}
              </p>
            </div>
            <label className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3">
              <span>
                <span className="block text-sm font-semibold text-white">Accepting orders</span>
                <span className="block text-xs text-white/50">Customers can only order while you are open.</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isOpen}
                onClick={() => setIsOpen((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${isOpen ? "bg-green-500" : "bg-white/20"}`}
              >
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${isOpen ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </label>
            {error && <ErrorNote message={error} />}
            <button type="submit" disabled={busy} className={`${BTN.dark} w-full`}>
              {busy ? "Saving…" : "Save restaurant details"}
            </button>
          </form>
        )}
      </Card>
    </Section>
  );
}
