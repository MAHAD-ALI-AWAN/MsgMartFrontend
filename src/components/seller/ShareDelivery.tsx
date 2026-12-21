"use client";

// When a shop delivers an order itself, its phone shares where the delivery is, so the buyer follows it on a map. Only the shop and the buyer see it.
import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppTools, hasAppTools } from "@/lib/app-tools";
import { riderApi } from "@/lib/rider";
import { getAccessToken } from "@/lib/session";

const SEND_EVERY_MS = 4_000;

export function ShareDelivery({ orderId }: { orderId: number }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState("");
  const watch = useRef<number | null>(null);
  const last = useRef(0);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);

  function stop() {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    void lock.current?.release().catch(() => undefined);
    lock.current = null;
    if (hasAppTools()) void AppTools.stopTracking().catch(() => undefined);
    setOn(false);
  }

  useEffect(() => () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
  }, []);

  async function start() {
    setNote("");
    if (!navigator.geolocation) return setNote("This phone cannot share its location.");
    try {
      lock.current = (await (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen")) ?? null;
    } catch {
      lock.current = null;
    }
    // On the phone app a service keeps sending with the screen off.
    if (hasAppTools()) void AppTools.startTracking({ url: `${process.env.NEXT_PUBLIC_API_URL}/riders/shop-location/${orderId}`, token: getAccessToken() }).catch(() => undefined);
    watch.current = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - last.current < SEND_EVERY_MS) return;
        last.current = now;
        const speed = position.coords.speed;
        riderApi(`shop-location/${orderId}`, { lat: position.coords.latitude, lng: position.coords.longitude, ...(typeof speed === "number" && speed >= 0 ? { speed } : {}) }, "PUT").catch((problem: Error) => {
          setNote(problem.message);
          stop();
        });
      },
      (problem) => {
        setNote(problem.code === problem.PERMISSION_DENIED ? "Location is off for MsgMart. Turn it on in the phone's settings, then try again." : "Your location could not be found. Go outside or near a window and try again.");
        stop();
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 }
    );
    setOn(true);
  }

  return (
    <div className="mt-2 space-y-1">
      <Button type="button" onClick={() => (on ? stop() : void start())} className={on ? "h-10 rounded-full bg-emerald-600 px-4 text-white hover:bg-emerald-500" : "h-10 rounded-full border border-shade-700 bg-transparent px-4 text-white hover:bg-shade-800"}>
        <MapPin className="mr-1 size-4" />
        {on ? "Sharing the delivery place: tap to stop" : "Share the delivery place with the buyer"}
      </Button>
      {note && <p className="text-xs text-amber-300">{note}</p>}
    </div>
  );
}
