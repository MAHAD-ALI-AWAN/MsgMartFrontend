"use client";

// A small live map: the rider (🛵) and, when the buyer shared it, the place to deliver to (📍).
// Drawn with Leaflet and OpenStreetMap. The rider glides from one reported place to the next, like in a taxi app,
// instead of jumping every few seconds.
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { metresApart, roadBetween } from "@/lib/route";

type Point = { lat: number; lng: number };

/** How long the glide to a new place takes: about the time between two reports. */
const GLIDE_MS = 4_000;

const pin = (L: typeof import("leaflet"), emoji: string) =>
  // A drawn pin: no picture files to load.
  L.divIcon({ className: "", html: `<div style="font-size:28px;line-height:28px;filter:drop-shadow(0 1px 2px #000)">${emoji}</div>`, iconSize: [28, 28], iconAnchor: [14, 24] });

export function RiderMap({ rider, dest, label, icon = "🛵" }: { rider?: Point | null; dest?: Point | null; label: string; icon?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const lib = useRef<typeof import("leaflet") | null>(null);
  const riderPin = useRef<import("leaflet").Marker | null>(null);
  const destPin = useRef<import("leaflet").Marker | null>(null);
  const line = useRef<import("leaflet").Polyline | null>(null);
  // The road to the buyer: a white edge under a thick blue line, like a taxi app. Asked again only when the rider has gone a good way or a while has passed.
  const road = useRef<{ edge: import("leaflet").Polyline; main: import("leaflet").Polyline } | null>(null);
  const asked = useRef<{ from: Point; to: Point; at: number } | null>(null);
  const asking = useRef(false);
  const latest = useRef({ rider, dest });
  // Where the marker is drawn now, and the glide it is on.
  const shown = useRef<Point | null>(null);
  const glide = useRef<{ from: Point; to: Point; start: number } | null>(null);
  const frame = useRef(0);
  const fitted = useRef(false);

  const step = useRef((now: number) => {
    void now;
  });
  useEffect(() => {
    step.current = (now: number) => {
      const g = glide.current;
      const L = lib.current;
      if (!g || !L || !riderPin.current) return;
      const t = Math.min(1, (now - g.start) / GLIDE_MS);
      const eased = t * (2 - t);
      const here = { lat: g.from.lat + (g.to.lat - g.from.lat) * eased, lng: g.from.lng + (g.to.lng - g.from.lng) * eased };
      shown.current = here;
      riderPin.current.setLatLng([here.lat, here.lng]);
      const d = latest.current.dest;
      if (d && !road.current) line.current?.setLatLngs([[here.lat, here.lng], [d.lat, d.lng]]);
      // The map follows the rider only when they are about to leave the screen.
      const made = map.current;
      if (made && !made.getBounds().pad(-0.2).contains([here.lat, here.lng])) made.panTo([here.lat, here.lng], { animate: true, duration: 0.8 });
      if (t < 1) frame.current = requestAnimationFrame((time) => step.current(time));
    };
  });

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
        if (riderPin.current && shown.current) {
          // Glide from where the marker is now to the new place.
          glide.current = { from: shown.current, to: r, start: performance.now() };
          cancelAnimationFrame(frame.current);
          frame.current = requestAnimationFrame((time) => step.current(time));
        } else {
          riderPin.current = L.marker([r.lat, r.lng], { icon: pin(L, icon), title: "Rider" }).addTo(made);
          shown.current = r;
        }
      } else {
        cancelAnimationFrame(frame.current);
        riderPin.current?.remove();
        riderPin.current = null;
        shown.current = null;
        glide.current = null;
      }
      if (d) {
        if (destPin.current) destPin.current.setLatLng([d.lat, d.lng]);
        else destPin.current = L.marker([d.lat, d.lng], { icon: pin(L, "📍"), title: "Delivery place" }).addTo(made);
      } else {
        destPin.current?.remove();
        destPin.current = null;
      }
      // The road from the rider to the place. Until it is known (or if it cannot be found) a dotted straight line stands in.
      if (r && d) {
        if (!road.current && !line.current) line.current = L.polyline([[r.lat, r.lng], [d.lat, d.lng]], { color: "#8b7cff", weight: 3, dashArray: "6 8", opacity: 0.8 }).addTo(made);
        const last = asked.current;
        const due = !last || metresApart(last.from, r) > 120 || metresApart(last.to, d) > 30 || Date.now() - last.at > 45_000;
        if (due && !asking.current) {
          asking.current = true;
          asked.current = { from: r, to: d, at: Date.now() };
          void roadBetween(r, d).then((found) => {
            asking.current = false;
            const now = map.current;
            if (!found || !now || !lib.current) return;
            if (!road.current) {
              const edge = lib.current.polyline(found.points, { color: "#ffffff", weight: 10, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(now);
              const main = lib.current.polyline(found.points, { color: "#1a73e8", weight: 6, opacity: 1, lineCap: "round", lineJoin: "round" }).addTo(now);
              road.current = { edge, main };
              line.current?.remove();
              line.current = null;
            } else {
              road.current.edge.setLatLngs(found.points);
              road.current.main.setLatLngs(found.points);
            }
          });
        }
      } else {
        line.current?.remove();
        line.current = null;
        road.current?.edge.remove();
        road.current?.main.remove();
        road.current = null;
        asked.current = null;
      }
      // Both on screen the first time they are known; after that the map is left where the person put it.
      if (!fitted.current) {
        if (r && d) {
          made.fitBounds(L.latLngBounds([[r.lat, r.lng], [d.lat, d.lng]]), { padding: [36, 36], maxZoom: 17 });
          fitted.current = true;
        } else if (r || d) {
          made.setView([(r ?? d)!.lat, (r ?? d)!.lng], Math.max(made.getZoom(), 15));
          fitted.current = Boolean(r);
        }
      }
    };
    draw.current();
  }, [rider?.lat, rider?.lng, dest?.lat, dest?.lng, rider, dest, icon]);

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
      cancelAnimationFrame(frame.current);
      map.current?.remove();
      map.current = null;
      riderPin.current = null;
      destPin.current = null;
      line.current = null;
      road.current = null;
      asked.current = null;
      asking.current = false;
      shown.current = null;
      fitted.current = false;
    };
  }, []);

  return <div ref={box} role="img" aria-label={`Map: ${label}`} className="z-0 h-52 w-full overflow-hidden rounded-xl bg-shade-800" />;
}
