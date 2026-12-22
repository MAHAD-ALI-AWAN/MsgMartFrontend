"use client";

// The rider's orders on the road, and the switch that shares their place with the buyers waiting for them.
import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { RiderMap } from "@/components/store/RiderMap";
import { money } from "@/components/ToolFields";
import { supportApi } from "@/lib/support";
import { riderApi, type AvailableOrder, type Deliveries as Data, type Delivery, type Split } from "@/lib/rider";
import { getAccessToken } from "@/lib/session";
import { toSearchImage } from "@/lib/photo";
import { ReceiptField } from "@/components/ReceiptField";
import { AppTools, hasAppTools } from "@/lib/app-tools";
import { cn } from "@/lib/utils";

/** The place is sent at most this often. */
const SEND_EVERY_MS = 4_000;

export function Deliveries() {
  const [data, setData] = useState<Data | null>(null);
  const [sharing, setSharing] = useState(false);
  const [note, setNote] = useState("");
  const [sentAt, setSentAt] = useState(0);
  // Where this phone is, for the map; the buyer's place is the other pin.
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [accepting, setAccepting] = useState(0);
  /** Shops of a trip the rider has collected the parcel from (kept on this phone, by order id). */
  const [picked, setPicked] = useState<Record<number, boolean>>(() => {
    try { return typeof window === "undefined" ? {} : (JSON.parse(window.localStorage.getItem("msgmart:picked") ?? "{}") as Record<number, boolean>); } catch { return {}; }
  });
  const pick = (id: number) => setPicked((now) => {
    const next = { ...now, [id]: !now[id] };
    try { window.localStorage.setItem("msgmart:picked", JSON.stringify(next)); } catch { /* storage full or blocked */ }
    return next;
  });
  /** A trip's parcels must all be in the bag before it is handed over. */
  const stillToPick = (bundleId?: string | null) => (bundleId && data?.route?.bundleId === bundleId ? data.route.stops.filter((stop) => !picked[stop.orderId]).length : 0);
  /** Orders staff sent out that nobody has taken yet. */
  const [waiting, setWaiting] = useState<AvailableOrder[]>([]);
  /** Delivered orders whose money the rider still has to send the shop and MsgMart. */
  const [split, setSplit] = useState<Split | null>(null);
  /** The photo or screenshot of the transfer to MsgMart, which goes with its transaction id. */
  const [receipt, setReceipt] = useState("");
  /** What the agent charged for sending the cash in; MsgMart repays it. */
  const [fee, setFee] = useState("");
  const [refs, setRefs] = useState<Record<number, string>>({});
  const watch = useRef<number | null>(null);
  const last = useRef(0);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);
  const resumed = useRef(false);

  const load = useCallback(
    () =>
      Promise.all([
        riderApi<Data>("deliveries").then(setData, (problem: Error) => setNote(problem.message)),
        riderApi<{ rows: AvailableOrder[] }>("available").then(({ rows }) => setWaiting(rows), () => undefined),
        riderApi<Split>("split").then(setSplit, () => undefined),
      ]),
    []
  );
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

  /** The rider says today's cash was sent to MsgMart in one transfer, with its transaction id. */
  async function sendMoney() {
    if (!receipt) return setNote("Add the photo or screenshot of the transfer receipt.");
    setAccepting(-1);
    setNote("");
    try {
      setSplit(await riderApi<Split>("split-all", { msgmartRef: refs[0] ?? "", receipt, ...(Number(fee) > 0 ? { fee: Math.round(Number(fee)) } : {}) }));
      setRefs({});
      setReceipt("");
      setFee("");
      setNote("Thank you. MsgMart will confirm when the money reaches its account.");
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not save it.");
    }
    setAccepting(0);
  }

  /** Takes a waiting order. The first rider to ask gets it; the others are told it is gone. */
  async function take(id: number) {
    setAccepting(id);
    setNote("");
    try {
      setData(await riderApi<Data>(`available/${id}/accept`, {}));
      setNote(`Order #${id} is yours. Collect it from the shop.`);
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not take it.");
    }
    void load();
    setAccepting(0);
  }

  /** The rider tells admin support about a locked code; the profile is no longer at risk. */
  const [reachNote, setReachNote] = useState<{ id: number; ok: boolean; text: string } | null>(null);
  async function reachSupport(id: number) {
    setAccepting(id);
    setReachNote(null);
    try {
      await supportApi(`door-check/${id}/rider-contact`, {});
      setReachNote({ id, ok: true, text: `Sent to admin support at ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. They can see your name and will contact you.` });
      await load();
    } catch (problem) {
      setReachNote({ id, ok: false, text: `${problem instanceof Error ? problem.message : "It did not send."} Tap the button again now.` });
    }
    setAccepting(0);
  }

  /** The order being handed over, and who the rider says took it. */
  const [handing, setHanding] = useState<{ id: number; name: string; code: string; opened: boolean } | null>(null);
  async function finish(id: number, receivedBy: string, code: string, opened: boolean) {
    if (!opened) return setNote("Ask the buyer to open the parcel and check it in front of you first.");
    if (receivedBy.trim().length < 2) return setNote("Write the name of the person who took the parcel.");
    if (!/^\d{4}$/.test(code.trim())) return setNote("Ask the buyer for their 4-digit delivery code.");
    setAccepting(id);
    setNote("");
    try {
      setData(await riderApi<Data>(`deliveries/${id}/delivered`, { receivedBy: receivedBy.trim(), code: code.trim(), opened }));
      window.dispatchEvent(new Event("rider-delivered"));
      setHanding(null);
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not finish.");
      // The fifth wrong code locks the order: close the form and reload so the support box shows at once.
      if (problem instanceof Error && /too many wrong codes/i.test(problem.message)) setHanding(null);
      void load();
    }
    setAccepting(0);
  }

  /** The parcel was opened at the door and the item is wrong or damaged: why, and photos taken with the camera. */
  const [problem, setProblem] = useState<{ id: number; reason: string; photos: string[] } | null>(null);
  async function addProofPhoto(file: File | undefined) {
    if (!file || !problem || problem.photos.length >= 3) return;
    try {
      const image = await toSearchImage(file);
      setProblem((old) => old && { ...old, photos: [...old.photos, image] });
    } catch {
      setNote("That photo could not be read. Try again.");
    }
  }
  async function sendProblem() {
    if (!problem) return;
    if (problem.reason.trim().length < 3) return setNote("Write what is wrong with the item.");
    if (!problem.photos.length) return setNote("Take at least one photo of the problem.");
    setAccepting(problem.id);
    setNote("");
    try {
      setData(await riderApi<Data>(`deliveries/${problem.id}/item-problem`, { reason: problem.reason.trim(), images: problem.photos }));
      setProblem(null);
    } catch (failure) {
      setNote(failure instanceof Error ? failure.message : "Could not save that.");
    }
    setAccepting(0);
  }

  /** The buyer would not take a cash parcel: it goes back to the shop. */
  async function refuse(id: number) {
    const reason = window.prompt(`Did the buyer refuse order #${id} at the door? It is cancelled and you take the parcel back to the shop. Write why they refused:`);
    if (!reason || reason.trim().length < 3) return;
    setAccepting(id);
    setNote("");
    try {
      setData(await riderApi<Data>(`deliveries/${id}/refused`, { reason: reason.trim() }));
      setHanding(null);
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Could not save that.");
    }
    setAccepting(0);
  }

  /** Going on duty: the place is shared even with no order. */
  async function goOn() {
    await riderApi("duty", { on: true }, "PUT").catch((problem: Error) => setNote(problem.message));
    await start();
  }

  function goOff() {
    stop();
    if (hasAppTools()) void AppTools.stopTracking().catch(() => undefined);
    void riderApi("duty", { on: false }, "PUT").catch(() => undefined);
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
    // On the phone app a service keeps sending with the screen off; the page keeps drawing the map.
    if (hasAppTools()) void AppTools.startTracking({ url: `${process.env.NEXT_PUBLIC_API_URL}/riders/location`, token: getAccessToken() }).catch(() => undefined);
    watch.current = navigator.geolocation.watchPosition(
      (position) => {
        setMe({ lat: position.coords.latitude, lng: position.coords.longitude });
        const now = Date.now();
        if (now - last.current < SEND_EVERY_MS) return;
        last.current = now;
        riderApi("location", { lat: position.coords.latitude, lng: position.coords.longitude, ...(typeof position.coords.speed === "number" && position.coords.speed >= 0 ? { speed: position.coords.speed } : {}) }, "PUT").then(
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

  // A rider who was on duty when the app closed is back on duty when it opens.
  useEffect(() => {
    if (data?.onDuty && !resumed.current && !watch.current) {
      resumed.current = true;
      void start();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.onDuty]);

  if (!data?.rider) return null;
  // The orders of one trip go to the same buyer in one handover: one card, one map, one button, one total.
  const orders = data.orders.reduce<Delivery[]>((cards, row) => {
    const first = row.bundleId ? cards.find((card) => card.bundleId === row.bundleId) : undefined;
    if (!first) return [...cards, { ...row, parts: row.bundleId ? [row.id] : undefined }];
    first.parts = [...(first.parts ?? [first.id]), row.id].sort((a, b) => a - b);
    first.items += row.items;
    first.collect += row.collect;
    first.total += row.total;
    first.accepted = first.accepted && row.accepted;
    first.doorLocked = first.doorLocked || row.doorLocked;
    if (row.id < first.id) first.id = row.id;
    return cards;
  }, []);
  return (
    <Card icon={Navigation} title="Deliveries" description={orders.length ? "Orders MsgMart gave you. Buyers see you on a map while you share your location." : "No order for you right now. New ones appear here, and you get a notification."}>
      {(
        <div className="space-y-3">
          <div className={cn("flex items-center gap-3 rounded-2xl border p-3", sharing ? "border-emerald-500/40 bg-emerald-500/10" : "border-shade-700")}>
            <MapPin className={cn("size-5 shrink-0", sharing ? "text-emerald-300" : "text-shade-400")} />
            <p className="min-w-0 flex-1 text-xs text-shade-200">
              {sharing ? `On duty: sharing your location${sentAt ? ` · last sent ${new Date(sentAt).toLocaleTimeString()}` : "…"}` : "Off duty. MsgMart cannot see where you are, so it cannot choose you by distance."}
            </p>
            <Button className={cn("rounded-full", sharing ? "bg-rose-600 text-white hover:bg-rose-500" : "bg-emerald-600 text-white hover:bg-emerald-500")} onClick={() => (sharing ? goOff() : void goOn())}>{sharing ? "Go off duty" : "Go on duty"}</Button>
          </div>
          <p className="text-[11px] text-shade-500">Stay on duty and the phone keeps sending your place even with the screen off (a notification shows while it does). MsgMart staff see your place to choose who goes to a shop, and the buyer of an order you carry sees it until it is delivered. Go off duty when you stop working and your place is forgotten.</p>
          {split?.on && split.summary && (
            <div className="space-y-3 rounded-2xl border border-shade-700 bg-shade-900/80 p-3">
              <p className="text-sm font-semibold text-white">My money</p>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-xl bg-amber-500/15 p-2"><p className="text-shade-300">To pay MsgMart</p><p className="text-base font-bold text-amber-200">PKR {split.summary.toGive.total.toLocaleString()}</p></div>
                <div className="rounded-xl bg-emerald-500/15 p-2"><p className="text-shade-300">Paid to MsgMart</p><p className="text-base font-bold text-emerald-200">PKR {split.summary.given.total.toLocaleString()}</p></div>
                <div className="rounded-xl bg-sky-500/15 p-2"><p className="text-shade-300">To receive from MsgMart</p><p className="text-base font-bold text-sky-200">PKR {split.summary.msgmartOwesYou.toLocaleString()}</p></div>
              </div>
              {split.summary.given.total > split.summary.given.confirmed && <p className="text-xs text-sky-200">PKR {(split.summary.given.total - split.summary.given.confirmed).toLocaleString()} is paid and waiting for MsgMart to confirm it arrived.</p>}
              {split.summary.youOweMsgmart > 0 && <p className="text-xs text-amber-200">Earlier balance payable to MsgMart: PKR {split.summary.youOweMsgmart.toLocaleString()}.</p>}
              {split.summary.keptCharge > 0 && <p className="text-xs text-shade-400">Delivery charge you kept on earlier orders: PKR {split.summary.keptCharge.toLocaleString()}.</p>}
              <p className="text-[11px] text-shade-500">You pay MsgMart only. MsgMart settles with the shops.</p>
            </div>
          )}
          {split && split.rows.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3">
              <p className="text-sm font-semibold text-white">Pay MsgMart today</p>
              {split.summary && split.summary.limit > 0 && (
                <p className={split.summary.toGive.total >= split.summary.limit ? "text-xs font-semibold text-rose-300" : "text-xs text-shade-300"}>
                  {split.summary.toGive.total >= split.summary.limit ? `You hold PKR ${split.summary.toGive.total.toLocaleString()}, the limit is PKR ${split.summary.limit.toLocaleString()}. Pay MsgMart now to take new orders.` : `You hold PKR ${split.summary.toGive.total.toLocaleString()} of MsgMart's cash. At PKR ${split.summary.limit.toLocaleString()} you must pay before taking more orders.`}
                </p>
              )}
              {split.msgmart && <p className="text-xs text-amber-100">Pay to <b>{split.msgmart.method}: {split.msgmart.account}</b> ({split.msgmart.name}), in one transfer. Then write the transaction id once and add the receipt photo. Send the whole amount in one transfer. If you hold less than the limit, wait and send everything together so you do not go to the agent again and again. MsgMart repays the agent&apos;s charge and pays your delivery charges later (see My earnings).</p>}
              <p className="text-sm text-white">Total payable to MsgMart: <b>PKR {split.rows.reduce((sum, row) => sum + row.msgmartAmount, 0).toLocaleString()}</b> for {split.rows.length} order{split.rows.length === 1 ? "" : "s"}</p>
              <details className="rounded-xl border border-shade-800 p-2 text-xs text-shade-300">
                <summary className="cursor-pointer">Which orders</summary>
                <ul className="mt-1 space-y-1">
                  {split.rows.map((row) => <li key={row.orderId}>Order #{row.orderId} · {row.shop}: collected PKR {row.cash.toLocaleString()}, send all PKR {row.msgmartAmount.toLocaleString()}</li>)}
                </ul>
              </details>
              <input className="h-9 w-full rounded-lg border border-shade-700 bg-shade-900 px-2 text-sm text-white" placeholder="Transaction id (optional: read from the slip)" value={refs[0] ?? ""} onChange={(event) => setRefs({ 0: event.target.value })} />
              <input className="h-9 w-full rounded-lg border border-shade-700 bg-shade-900 px-2 text-sm text-white" type="number" inputMode="numeric" min={0} placeholder="What the agent charged you (optional, MsgMart repays it)" value={fee} onChange={(event) => setFee(event.target.value)} aria-label="Charge the agent took" />
              <ReceiptField label="Receipt of the transfer (photo or screenshot)" value={receipt} onChange={(image) => { setReceipt(image); if (image) setNote(""); }} onError={setNote} />
              <Button className="w-full rounded-full bg-amber-600 text-white hover:bg-amber-500" disabled={accepting === -1 || !receipt} onClick={() => void sendMoney()}>{accepting === -1 ? "Saving…" : "Confirm payment sent"}</Button>
            </div>
          )}
          {data.route && data.route.stops.length > 1 && (
            <div className="space-y-2 rounded-2xl border border-sky-500/40 bg-sky-500/10 p-3">
              <p className="text-sm font-semibold text-white">Your trip: {data.route.stops.length} shops, then the buyer</p>
              <p className="text-[11px] text-sky-100/80">In this order, the shortest way. The buyer paid you for the whole trip, by the kilometre.</p>
              <ol className="space-y-1.5">
                {data.route.stops.map((stop) => (
                  <li key={stop.orderId} className="flex gap-2 rounded-xl bg-shade-900/80 p-2 text-xs text-shade-100">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sky-600 font-bold text-white">{stop.step}</span>
                    <span className="min-w-0 flex-1"><b>{stop.shop}</b> · order #{stop.orderId} · {stop.items} item{stop.items === 1 ? "" : "s"}{stop.address ? <><br /><span className="text-shade-400">{stop.address}</span></> : null}
                      <span className="mt-1.5 flex gap-2">
                        {(stop.place || stop.address) && <a href={stop.place ? `https://www.google.com/maps/dir/?api=1&destination=${stop.place.lat},${stop.place.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.address)}`} target="_blank" rel="noreferrer" className="rounded-full border border-sky-500/50 px-2.5 py-1 text-[11px] text-sky-200">Directions</a>}
                        <button type="button" onClick={() => pick(stop.orderId)} className={picked[stop.orderId] ? "rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white" : "rounded-full border border-shade-600 px-2.5 py-1 text-[11px] text-shade-200"}>{picked[stop.orderId] ? "✓ Picked up" : "Picked up?"}</button>
                      </span></span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {(sharing || waiting.length > 0) && (
            <div className="space-y-2 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-3">
              <p className="text-sm font-semibold text-white">Orders waiting for a rider</p>
              {!sharing && <p className="text-xs text-amber-200">Go on duty to take one.</p>}
              {waiting.length === 0 ? (
                <p className="text-xs text-shade-300">Nothing waiting. When MsgMart sends an order out you get a notification: the first rider to accept it takes it.</p>
              ) : (
                <ul className="space-y-2">
                  {waiting.map((order) => (
                    <li key={order.id} className="rounded-xl border border-shade-800 bg-shade-900/80 p-3 text-sm">
                      <p className="font-semibold text-white">{order.shops && order.shops > 1 ? `Trip · ${order.shops} shops` : `Order #${order.id}`} · {order.items} item{order.items === 1 ? "" : "s"}</p>
                      <p className="text-xs text-shade-200">Collect from <b>{order.pickup}</b>{order.shops && order.shops > 1 ? " (the app shows the best order after you take it)" : ""}</p>
                      <p className="text-xs text-shade-300">Deliver to {order.dropCity}{order.km !== null ? ` · shop is ${order.km} km from you` : ""}</p>
                      <p className="mt-1 text-xs"><span className="font-semibold text-emerald-300">You earn PKR {order.earn.toLocaleString()}</span>{order.collect ? <span className="text-amber-300"> · cash to collect PKR {order.collect.toLocaleString()}</span> : null}</p>
                      <Button className="mt-2 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={!sharing || accepting === order.id} onClick={() => void take(order.id)}>{accepting === order.id ? "Taking…" : "Accept this order"}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {(data.lockedSettled ?? []).map((done) => done.needsContact ? (
            <div key={`settled-${done.id}`} role="alert" className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-100">
              <p className="font-semibold">Too many OTP code failure attempts, reach out to admin support within 5 minutes, or your profile will be deactivated.</p>
              <p>Order #{done.id}: the buyer confirmed the code in their app, so the delivery is complete. Admin support still needs to ask you why the code failed at the door.</p>
              <Button className="h-10 w-full rounded-full bg-rose-600 text-white hover:bg-rose-500" disabled={accepting === done.id} onClick={() => void reachSupport(done.id)}>{accepting === done.id ? "Sending…" : "Reach out to admin support"}</Button>
              {reachNote?.id === done.id && <p className={reachNote.ok ? "font-semibold text-emerald-300" : "font-semibold text-amber-200"}>{reachNote.text}</p>}
            </div>
          ) : (
            <div key={`settled-${done.id}`} role="status" className="space-y-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-100">
              <p className="font-semibold">Order #{done.id}: the locked code is settled.</p>
              <p>{done.by === "buyer" ? "The buyer confirmed the delivery code in their app, so this delivery is complete." : "MsgMart support confirmed with the buyer, so this delivery is complete."} {done.contacted ? "Admin support has your message and will ask you what happened." : "Next time, reach out to admin support as soon as a code locks."}</p>
            </div>
          ))}
          {orders.length > 0 && <ul className="space-y-2">
            {orders.map((order) => (
              <li key={order.id} className="rounded-2xl border border-shade-800 bg-shade-900/70 p-3 text-sm">
                <p className="font-semibold text-white">{order.parts && order.parts.length > 1 ? `Trip · orders ${order.parts.map((id) => `#${id}`).join(" + ")}` : `Order #${order.id}`} · {order.items} item{order.items === 1 ? "" : "s"}</p>
                {order.parts && order.parts.length > 1 && <p className="text-[11px] text-sky-200">Same buyer, same place: one handover, one delivery code, one amount to collect.</p>}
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
                {order.accepted && problem?.id === order.id && (
                  <div className="mt-2 space-y-2 rounded-xl border border-rose-500/40 p-3">
                    <label className="block text-xs text-shade-300">What is wrong with the item? The buyer opened the parcel in front of you.</label>
                    <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-sm text-white" maxLength={200} value={problem.reason} onChange={(event) => setProblem({ ...problem, reason: event.target.value })} aria-label="What is wrong with the item" />
                    <div className="flex flex-wrap gap-2">
                      {problem.photos.map((photo, n) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={n} src={photo} alt={`Problem photo ${n + 1}`} className="size-16 rounded-lg object-cover" />
                      ))}
                      {problem.photos.length < 3 && (
                        <label className="flex size-16 cursor-pointer items-center justify-center rounded-lg border border-dashed border-shade-600 text-center text-[11px] text-shade-300">
                          + Photo
                          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => { void addProofPhoto(event.target.files?.[0]); event.target.value = ""; }} />
                        </label>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button className="flex-1 rounded-full bg-rose-600 text-white hover:bg-rose-500" disabled={accepting === order.id} onClick={() => void sendProblem()}>{accepting === order.id ? "Saving…" : "Cancel the order"}</Button>
                      <Button variant="outline" className="rounded-full" disabled={accepting === order.id} onClick={() => setProblem(null)}>Back</Button>
                    </div>
                    <p className="text-[11px] text-shade-500">The order is cancelled and you take the parcel back to the shop. This does not count against the buyer. Staff see your photos.</p>
                  </div>
                )}
                {order.doorLocked && (
                  <div role="alert" className="mt-2 space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-100">
                    <p className="font-semibold">Too many OTP code failure attempts, reach out to admin support within 5 minutes, or your profile will be deactivated.</p>
                    {order.doorContacted ? (
                      <p>✓ Admin support has your message and can see your name. Stay with the parcel until they tell you what to do.</p>
                    ) : (
                      <>
                        <p>Do not hand over the parcel. Tell admin support now:</p>
                        <Button className="h-10 w-full rounded-full bg-rose-600 text-white hover:bg-rose-500" disabled={accepting === order.id} onClick={() => void reachSupport(order.id)}>{accepting === order.id ? "Sending…" : "Reach out to admin support"}</Button>
                      </>
                    )}
                    {reachNote?.id === order.id && <p className={reachNote.ok ? "font-semibold text-emerald-300" : "font-semibold text-amber-200"}>{reachNote.text}</p>}
                  </div>
                )}
                {order.accepted && !order.doorLocked && handing?.id !== order.id && problem?.id !== order.id && (
                  <>
                  {stillToPick(order.bundleId) > 0 && <p className="mt-2 text-xs text-amber-200">Mark every shop as picked up first ({stillToPick(order.bundleId)} to go).</p>}
                  <Button disabled={stillToPick(order.bundleId) > 0} className="mt-2 w-full rounded-full bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-40" onClick={() => setHanding({ id: order.id, name: order.customerName, code: "", opened: false })}>
                    {order.collect ? `Delivered · I took PKR ${order.collect.toLocaleString()}` : "Delivered to the buyer"}
                  </Button>
                  </>
                )}
                {order.accepted && handing?.id !== order.id && problem?.id !== order.id && order.collect > 0 && (
                  <button type="button" disabled={accepting === order.id} onClick={() => void refuse(order.id)} className="mt-1.5 w-full text-center text-xs text-rose-300 underline">The buyer refused the parcel</button>
                )}
                {order.accepted && handing?.id === order.id && (
                  <div className="mt-2 space-y-2 rounded-xl border border-emerald-500/40 p-3">
                    <label className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-100">
                      <input type="checkbox" className="mt-0.5 size-4" checked={handing.opened} onChange={(event) => setHanding({ ...handing, opened: event.target.checked })} />
                      <span>The buyer opened the parcel in front of me and checked the item. MsgMart riders always have the parcel opened at the door.</span>
                    </label>
                    <label className="block text-xs text-shade-300">Who took the parcel? (name, or how they are related to the buyer)</label>
                    <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-sm text-white" maxLength={60} value={handing.name} onChange={(event) => setHanding({ ...handing, name: event.target.value })} aria-label="Name of the person who took the parcel" />
                    <label className="block text-xs text-shade-300">Delivery code: the buyer shows 4 digits in their MsgMart order</label>
                    <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-center text-lg tracking-[0.5em] text-white" inputMode="numeric" maxLength={4} value={handing.code} onChange={(event) => setHanding({ ...handing, code: event.target.value.replace(/\D/g, "") })} aria-label="Buyer's delivery code" />
                    <div className="flex gap-2">
                      <Button className="flex-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-500" disabled={accepting === order.id} onClick={() => void finish(order.id, handing.name, handing.code, handing.opened)}>{accepting === order.id ? "Saving…" : "Confirm delivered"}</Button>
                      <Button variant="outline" className="rounded-full" disabled={accepting === order.id} onClick={() => setHanding(null)}>Back</Button>
                    </div>
                    <button type="button" disabled={accepting === order.id} onClick={() => { setProblem({ id: order.id, reason: "", photos: [] }); setHanding(null); }} className="w-full text-center text-xs text-rose-300 underline">The item is wrong or damaged</button>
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
          </ul>}
        </div>
      )}
      {note && <p role="alert" className="mt-2 text-xs text-rose-300">{note}</p>}
    </Card>
  );
}
