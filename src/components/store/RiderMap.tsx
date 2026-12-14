"use client";

// A small live map: the rider (🛵) and, when the buyer shared it, the place to deliver to (📍).
// Drawn with Leaflet and OpenStreetMap.
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

type Point = { lat: number; lng: number };

const pin = (L: typeof import("leaflet"), emoji: string) =>
  // A drawn pin: no picture files to load.
  L.divIcon({ className: "", html: `<div style="font-size:28px;line-height:28px;filter:drop-shadow(0 1px 2px #000)">${emoji}</div>`, iconSize: [28, 28], iconAnchor: [14, 24] });

export function RiderMap({ rider, dest, label }: { rider?: Point | null; dest?: Point | null; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const riderPin = useRef<import("leaflet").Marker | null>(null);
  const destPin = useRef<import("leaflet").Marker | null>(null);
  const latest = useRef({ rider, dest });
  const lib = useRef<typeof import("leaflet") | null>(null);

  // Draws what the props say; called when the map is ready and whenever a place moves.
  const draw = useRef(() => {});
  useEffect(() => {
    latest.current = { rider, dest };
    draw.current = () => {
      const L = lib.current;
      const made = map.current;
      if (!L || !made) return;
      const { rider: r, dest: d } = latest.current;
      if (r) {
        if (riderPin.current) riderPin.current.setLatLng([r.lat, r.lng]);
        else riderPin.current = L.marker([r.lat, r.lng], { icon: pin(L, "🛵"), title: "Rider" }).addTo(made);
      } else {
        riderPin.current?.remove();
        riderPin.current = null;
      }
      if (d) {
        if (destPin.current) destPin.current.setLatLng([d.lat, d.lng]);
        else destPin.current = L.marker([d.lat, d.lng], { icon: pin(L, "📍"), title: "Delivery place" }).addTo(made);
      } else {
        destPin.current?.remove();
        destPin.current = null;
      }
      // Both on screen when both are known; otherwise follow the one there is.
      if (r && d) made.fitBounds(L.latLngBounds([[r.lat, r.lng], [d.lat, d.lng]]), { padding: [36, 36], maxZoom: 17 });
      else if (r || d) made.setView([(r ?? d)!.lat, (r ?? d)!.lng], Math.max(made.getZoom(), 15));
    };
    draw.current();
  }, [rider?.lat, rider?.lng, dest?.lat, dest?.lng, rider, dest]);

  // The map is made once.
  useEffect(() => {
    let gone = false;
    void import("leaflet").then((L) => {
      if (gone || !box.current || map.current) return;
      lib.current = L;
      const start = latest.current.rider ?? latest.current.dest ?? { lat: 0, lng: 0 };
      const made = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([start.lat, start.lng], 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(made);
      map.current = made;
      draw.current();
    });
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
      riderPin.current = null;
      destPin.current = null;
    };
  }, []);

  return <div ref={box} role="img" aria-label={`Map: ${label}`} className="z-0 h-52 w-full overflow-hidden rounded-xl bg-shade-800" />;
}
