"use client";

// The cities where MsgMart's own delivery runs. The list is kept by staff in the admin app; same rule as the server's.
import { useEffect, useState } from "react";
import { storeApi } from "@/lib/store";

export interface DeliveryCity {
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
  radiusKm: number;
}

function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** The listed city a shop is in: a map pin, when it has one, decides; without one the city it wrote does. */
export function cityOf(cities: DeliveryCity[], city: string | null | undefined, lat?: number | null, lng?: number | null) {
  if (typeof lat === "number" && typeof lng === "number") return cities.find((entry) => kmBetween(entry, { lat, lng }) <= entry.radiusKm) ?? null;
  const written = city ?? "";
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return cities.find((entry) => [entry.name, ...entry.aliases].some((word) => new RegExp(`\\b${escape(word)}\\b`, "i").test(written))) ?? null;
}

/** "Islamabad", "Islamabad and Lahore", "Islamabad, Lahore and Karachi". */
export function cityNames(cities: DeliveryCity[]) {
  const names = cities.map((entry) => entry.name);
  if (names.length <= 1) return names[0] ?? "no city yet";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The list of cities, or null until it has loaded. */
export function useDeliveryCities() {
  const [cities, setCities] = useState<DeliveryCity[] | null>(null);
  useEffect(() => {
    let live = true;
    storeApi<{ cities: DeliveryCity[] }>("delivery-cities").then((answer) => live && setCities(answer.cities), () => undefined);
    return () => { live = false; };
  }, []);
  return cities;
}
