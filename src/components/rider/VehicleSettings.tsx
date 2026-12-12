"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, ErrorNote, INPUT, Section, Spinner, errorText } from "@/components/app/ui";

type Availability = { is_online: boolean; vehicle_type: string | null; plate_number: string | null };

const VEHICLES = ["Motorcycle", "Bicycle", "Car", "Tuk-tuk", "On foot"];

/** Rider's vehicle details, shown inside the Profile tab. */
export function VehicleSettings({ token, toast }: { token: string; toast: ToastFn }) {
  const [state, setState] = useState<Availability | null>(null);
  const [vehicle, setVehicle] = useState("");
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ availability: Availability }>("/api/rider/availability", { token })
      .then((d) => {
        setState(d.availability);
        setVehicle(d.availability.vehicle_type ?? "");
        setPlate(d.availability.plate_number ?? "");
      })
      .catch((e) => setError(errorText(e)));
  }, [token]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return setError("Choose how you deliver");
    setBusy(true);
    setError(null);
    try {
      // The availability endpoint also carries vehicle details; keep the online state as it is.
      await api("/api/rider/availability", {
        token,
        body: { is_online: state?.is_online ?? false, vehicle_type: vehicle, plate_number: plate.trim() || undefined },
      });
      toast("Vehicle details saved");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Your vehicle">
      <Card>
        {!state && !error ? (
          <Spinner />
        ) : (
          <form onSubmit={save} className="space-y-4">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Vehicle type">
              {VEHICLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={vehicle === v}
                  onClick={() => setVehicle(v)}
                  className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                    vehicle === v ? "bg-orange-600 text-white" : "bg-white/[0.06] text-white/70 ring-1 ring-white/10"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            {vehicle !== "On foot" && vehicle !== "Bicycle" && (
              <div>
                <label htmlFor="plate" className="mb-1.5 block text-sm font-medium text-white/75">Plate number</label>
                <input
                  id="plate"
                  value={plate}
                  maxLength={20}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  placeholder="e.g. SSD 123A"
                  className={INPUT}
                />
              </div>
            )}
            {error && <ErrorNote message={error} />}
            <button type="submit" disabled={busy} className={`${BTN.dark} w-full`}>
              {busy ? "Saving…" : "Save vehicle"}
            </button>
          </form>
        )}
      </Card>
    </Section>
  );
}
