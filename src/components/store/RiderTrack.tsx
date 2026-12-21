"use client";

// What the buyer sees of a shipped order's delivery: the rider on a map when MsgMart delivers it,
// and a plain note when the shop delivers it itself (MsgMart cannot see those riders).
import { useEffect, useState } from "react";
import { Bike, Store } from "lucide-react";
import { riderApi, type Tracking } from "@/lib/rider";
import { RiderMap } from "./RiderMap";
import { RiderRadar } from "./RiderRadar";

const ago = (iso: string) => {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return seconds < 60 ? `${seconds} seconds ago` : `${Math.round(seconds / 60)} min ago`;
};

/** `forShop`: the shop's own view of an order (its rider, or its own delivery); otherwise the buyer's. */
export function RiderTrack({ orderId, forShop = false }: { orderId: number; forShop?: boolean }) {
  const [track, setTrack] = useState<Tracking | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    let alive = true;
    const look = () => {
      if (document.visibilityState === "hidden") return;
      riderApi<Tracking>(`${forShop ? "shop-track" : "track"}/${orderId}`).then((next) => alive && setTrack(next), () => undefined);
    };
    look();
    // The rider's place is asked for again every 4 seconds while the order is open, and the map glides between the answers.
    const timer = window.setInterval(() => { look(); tick((n) => n + 1); }, 4_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [orderId, forShop]);

  if (!track) return null;
  if (track.searching) return <RiderRadar since={track.searching.since} rings={track.searching.rings} wave={track.searching.wave} />;
  // Packed but not yet sent to riders: nothing to show yet.
  if (track.status === "packed") return null;
  if (track.mode === "shop" && !track.live) {
    return (
      <p className="flex gap-2 rounded-xl bg-shade-800/60 px-3 py-2 text-xs text-shade-300">
        <Store className="mt-0.5 size-4 shrink-0 text-shade-400" />
        {forShop ? "You deliver this order yourself. Share your live place below so the buyer can follow you on the map." : "This shop delivers the order itself. Its place on the map appears here as soon as the shop shares it; until then, message the shop for an update."}
      </p>
    );
  }
  if (!track.live || track.lat === undefined || track.lng === undefined) {
    return (
      <p className="flex gap-2 rounded-xl bg-brand-500/10 px-3 py-2 text-xs text-brand-100">
        <Bike className="mt-0.5 size-4 shrink-0 text-brand-300" />
        {track.rider ? `${track.rider.name} is bringing your order.` : "A MsgMart rider is bringing your order."} Their place on the map appears here as soon as they share it.
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      {typeof track.etaMinutes === "number" && !track.stale && (
        <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-200">Arriving in about {track.etaMinutes < 2 ? "a minute" : `${track.etaMinutes} minutes`} <span className="font-normal text-emerald-200/70">· a guess from where the rider is</span></p>
      )}
      <RiderMap rider={{ lat: track.lat, lng: track.lng }} dest={track.dest} label={`${track.rider?.name ?? "Your rider"} is here`} icon={track.mode === "shop" ? "🚚" : "🛵"} />
      <p className="flex items-center gap-2 text-xs text-shade-300">
        <Bike className="size-4 text-brand-300" />
        <span className="flex-1">{track.rider ? `${track.rider.name} · ${track.rider.vehicle}` : "Your rider"}</span>
        {track.dest && <span className="text-shade-400">📍 your place</span>}
        {track.updatedAt && <span className={track.stale ? "text-amber-300" : "text-emerald-300"}>{track.stale ? "Not updated lately · " : "Live · "}{ago(track.updatedAt)}</span>}
      </p>
    </div>
  );
}
