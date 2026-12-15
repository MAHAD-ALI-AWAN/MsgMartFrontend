"use client";

// The rider's orders on the road, and the switch that shares their place with the buyers waiting for them.
import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { RiderMap } from "@/components/store/RiderMap";
import { money } from "@/components/ToolFields";
import { riderApi, type Deliveries as Data } from "@/lib/rider";
import { cn } from "@/lib/utils";

/** The place is sent at most this often. */
const SEND_EVERY_MS = 10_000;

export function Deliveries() {
  const [data, setData] = useState<Data | null>(null);
  const [sharing, setSharing] = useState(false);
  const [note, setNote] = useState("");
  const [sentAt, setSentAt] = useState(0);
  // Where this phone is, for the map; the buyer's place is the other pin.
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [accepting, setAccepting] = useState(0);
  const watch = useRef<number | null>(null);
  const last = useRef(0);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);

  const load = useCallback(() => riderApi<Data>("deliveries").then(setData, (problem: Error) => setNote(problem.message)), []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 20_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const stop = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    void lock.current?.release().catch(() => undefined);
    lock.current = null;
    setSharing(false);
  }, []);
  useEffect(() => stop, [stop]);

  async function accept(id: number) {
    setAccepting(id);
    setNote("");
    try {
      setData(await riderApi<Data>(`deliveries/${id}/accept`, {}));
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not accept.");
    }
    setAccepting(0);
  }

  /** The order being handed over, and who the rider says took it. */
  const [handing, setHanding] = useState<{ id: number; name: string } | null>(null);
  async function finish(id: number, receivedBy: string) {
    if (receivedBy.trim().length < 2) return setNote("Write the name of the person who took the parcel.");
    setAccepting(id);
    setNote("");
    try {
      setData(await riderApi<Data>(`deliveries/${id}/delivered`, { receivedBy: receivedBy.trim() }));
      window.dispatchEvent(new Event("rider-delivered"));
      setHanding(null);
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not finish.");
    }
    setAccepting(0);
  }

  /** The buyer would not take a cash parcel: it goes back to the shop. */
  async function refuse(id: number) {
    if (!window.confirm(`Did the buyer refuse order #${id} at the door? It is cancelled and you take the parcel back to the shop.`)) return;
    setAccepting(id);
    setNote("");
    try {
      setData(await riderApi<Data>(`deliveries/${id}/refused`, {}));
      setHanding(null);
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not save that.");
    }
    setAccepting(0);
  }

  async function start() {
    setNote("");
    if (!navigator.geolocation) return setNote("This phone cannot share its location.");
    // The screen stays on while sharing: the phone stops sending when it sleeps.
    try {
      lock.current = await (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null;
    } catch {
      lock.current = null;
    }
    watch.current = navigator.geolocation.watchPosition(
      (position) => {
        setMe({ lat: position.coords.latitude, lng: position.coords.longitude });
        const now = Date.now();
        if (now - last.current < SEND_EVERY_MS) return;
        last.current = now;
        riderApi("location", { lat: position.coords.latitude, lng: position.coords.longitude }, "PUT").then(
          () => setSentAt(Date.now()),
          (problem: Error) => setNote(problem.message)
        );
      },
      (problem) => {
        setNote(problem.code === problem.PERMISSION_DENIED ? "Location is off for MsgMart. Turn it on in the phone's settings, then try again." : "Your location could not be found. Go outside or near a window.");
        stop();
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 }
    );
    setSharing(true);
  }

  if (!data?.rider) return null;
  const orders = data.orders;
  return (
    <Card icon={Navigation} title="Deliveries" description={orders.length ? "Orders MsgMart gave you. Buyers see you on a map while you share your location." : "No order for you right now. New ones appear here, and you get a notification."}>
      {orders.length > 0 && (
        <div className="space-y-3">
          <div className={cn("flex items-center gap-3 rounded-2xl border p-3", sharing ? "border-emerald-500/40 bg-emerald-500/10" : "border-shade-700")}>
            <MapPin className={cn("size-5 shrink-0", sharing ? "text-emerald-300" : "text-shade-400")} />
            <p className="min-w-0 flex-1 text-xs text-shade-200">
              {sharing ? `Sharing your location${sentAt ? ` · last sent ${new Date(sentAt).toLocaleTimeString()}` : "…"}` : "Not sharing. Buyers cannot see where you are."}
            </p>
            <Button className={cn("rounded-full", sharing ? "bg-rose-600 text-white hover:bg-rose-500" : "bg-emerald-600 text-white hover:bg-emerald-500")} onClick={() => (sharing ? stop() : void start())}>{sharing ? "Stop" : "Share"}</Button>
          </div>
          <p className="text-[11px] text-shade-500">Keep MsgMart open with the screen on while you ride; the phone stops sending when the app is closed. Only the buyer of an order you carry sees your place, and only until it is delivered.</p>
          <ul className="space-y-2">
            {orders.map((order) => (
              <li key={order.id} className="rounded-2xl border border-shade-800 bg-shade-900/70 p-3 text-sm">
                <p className="font-semibold text-white">Order #{order.id} · {order.items} item{order.items === 1 ? "" : "s"}</p>
                <p className="text-shade-200">{order.customerName}</p>
                <p className="text-xs text-shade-400">{order.address}, {order.city}</p>
                {order.slotFrom && order.slotTo && (
                  <p className="mt-1 text-xs font-medium text-sky-300">
                    Deliver between {new Date(order.slotFrom).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })} and {new Date(order.slotTo).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                  </p>
                )}
                {order.accepted && order.dest && (
                  <div className="mt-2 space-y-1">
                    <RiderMap rider={me} dest={order.dest} label={`Order ${order.id}: where to deliver`} />
                    <p className="text-[11px] text-shade-500">📍 is where the buyer was when they ordered{me ? "; 🛵 is you" : ". Tap Share to see yourself on the map too"}.</p>
                  </div>
                )}
                {order.accepted && !order.dest && <p className="mt-2 text-xs text-shade-400">The buyer did not share a location: use the address.</p>}
                {order.accepted && handing?.id !== order.id && (
                  <Button className="mt-2 w-full rounded-full bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => setHanding({ id: order.id, name: order.customerName })}>
                    {order.collect ? `Delivered · I took PKR ${order.collect.toLocaleString()}` : "Delivered to the buyer"}
                  </Button>
                )}
                {order.accepted && handing?.id !== order.id && order.collect > 0 && (
                  <button type="button" disabled={accepting === order.id} onClick={() => void refuse(order.id)} className="mt-1.5 w-full text-center text-xs text-rose-300 underline">The buyer refused the parcel</button>
                )}
                {order.accepted && handing?.id === order.id && (
                  <div className="mt-2 space-y-2 rounded-xl border border-emerald-500/40 p-3">
                    <label className="block text-xs text-shade-300">Who took the parcel? (name, or how they are related to the buyer)</label>
                    <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-sm text-white" maxLength={60} value={handing.name} onChange={(event) => setHanding({ id: order.id, name: event.target.value })} aria-label="Name of the person who took the parcel" />
                    <div className="flex gap-2">
                      <Button className="flex-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-500" disabled={accepting === order.id} onClick={() => void finish(order.id, handing.name)}>{accepting === order.id ? "Saving…" : "Confirm delivered"}</Button>
                      <Button variant="outline" className="rounded-full" disabled={accepting === order.id} onClick={() => setHanding(null)}>Back</Button>
                    </div>
                    <p className="text-[11px] text-shade-500">This cannot be undone. The buyer is told, and the name is kept with the order.</p>
                  </div>
                )}
                {!order.accepted && (
                  <Button className="mt-2 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={accepting === order.id} onClick={() => void accept(order.id)}>
                    {accepting === order.id ? "Accepting…" : "Accept this delivery"}
                  </Button>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <a href={`tel:${order.contact}`} className="inline-flex items-center gap-1 rounded-full border border-shade-700 px-3 py-1.5 text-xs text-white"><Phone className="size-3.5" />{order.contact}</a>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${order.address}, ${order.city}`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-shade-700 px-3 py-1.5 text-xs text-white"><Navigation className="size-3.5" />Directions</a>
                  <span className={cn("ml-auto text-xs font-medium", order.collect ? "text-amber-300" : "text-emerald-300")}>{order.collect ? `Collect ${money(order.collect)}` : "Paid by card"}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {note && <p role="alert" className="mt-2 text-xs text-rose-300">{note}</p>}
    </Card>
  );
}
