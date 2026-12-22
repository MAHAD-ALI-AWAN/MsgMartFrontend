"use client";

import { useEffect, useState } from "react";
import { supportApi } from "@/lib/support";
import { Check, CreditCard, Loader2, PackageCheck, RotateCcw, Star, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/session";
import { money, storeApi, type OrderStatus, type StoreOrder } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ReportProblem } from "./ReportProblem";
import { RiderTrack } from "./RiderTrack";
import { Unboxing } from "./Unboxing";
import { useNow } from "@/hooks/use-now";
import { apiFetch } from "@/lib/api-client";

const STEPS: OrderStatus[] = ["placed", "packed", "shipped", "delivered"];

export function OrderTracker({ order, onCancel, onAgain, onRate }: {
  order: StoreOrder;
  onCancel: (order: StoreOrder) => void;
  onAgain: (order: StoreOrder) => void;
  onRate: (productId: number) => void;
}) {
  const [asking, setAsking] = useState(false);
  const now = useNow();
  const [paying, setPaying] = useState(false);
  const [payNote, setPayNote] = useState("");
  const [paidNow, setPaidNow] = useState(false);
  const paid = Boolean(order.paid) || paidNow;
  const advance = order.paymentMethod === "card" ? 0 : (order.advance ?? 0);
  /** What is still to be paid online: the whole card order, or a cash order's advance (with its card charge). */
  const dueOnline = order.paymentMethod === "card" ? order.total : advance ? advance + (order.cardFee ?? 0) : 0;
  const unpaidCard = dueOnline > 0 && !paid && order.status === "placed";

  // The buyer pays in the browser and comes back: ask the server whether the money arrived.
  useEffect(() => {
    if (!unpaidCard) return;
    const look = () => {
      if (document.visibilityState === "hidden") return;
      storeApi<{ paid: boolean }>(`orders/${order.id}/pay/check`, {}).then((result) => result.paid && setPaidNow(true), () => undefined);
    };
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    // The money can reach the server a little after the buyer is back: keep asking for a couple of minutes.
    const again = setInterval(look, 4000);
    const stop = setTimeout(() => clearInterval(again), 150_000);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
      clearInterval(again);
      clearTimeout(stop);
    };
  }, [unpaidCard, order.id]);

  // The delivery code locked at the door: the helper asks whether the rider is really there.
  const [doorStep, setDoorStep] = useState<"" | "code" | "done">("");
  const [doorCode, setDoorCode] = useState("");
  const [doorNote, setDoorNote] = useState("");
  const [doorBusy, setDoorBusy] = useState(false);
  async function doorAnswer(answer: "here" | "missing") {
    setDoorBusy(true);
    setDoorNote("");
    try {
      const result = await supportApi<{ state: "resolved" | "escalated" }>(`door-check/${order.id}/answer`, { answer, ...(answer === "here" ? { code: doorCode.trim() } : {}) });
      setDoorStep("done");
      setDoorNote(result.state === "resolved" ? "Thank you. Your order is marked delivered." : "Thank you. MsgMart support has been told and will contact you.");
    } catch (problem) {
      setDoorNote(problem instanceof Error ? problem.message : "That did not work. Try again.");
    }
    setDoorBusy(false);
  }

  async function payNow() {
    setPaying(true);
    setPayNote("");
    try {
      const result = await storeApi<{ paid: boolean; url?: string }>(`orders/${order.id}/pay`, {});
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      setPayNote("Payment received.");
    } catch (problem) {
      setPayNote(problem instanceof Error ? problem.message : "The payment could not start.");
    }
    setPaying(false);
  }
  // Shared by the video and the problem report: a report needs the video.
  const [videoAt, setVideoAt] = useState(order.unboxingAt);
  const [justReported, setReported] = useState(false);
  const reported = justReported || Boolean(order.returnRequest);
  /** The report form is open; without a video yet, the upload moves into it. */
  const [reporting, setReporting] = useState(false);
  /** The parcel video is being sent: the report waits for it. */
  const [uploading, setUploading] = useState(false);
  const step = STEPS.indexOf(order.status);
  const cancellable = order.status === "placed" || order.status === "packed";

  return (
    <section aria-label={`Order ${order.id}`} className="w-full max-w-md space-y-3 rounded-2xl border border-shade-800 bg-shade-900 p-3">
      <div className="flex items-center gap-2">
        {order.status === "cancelled" ? <XCircle className="size-4 text-rose-300" /> : <PackageCheck className="size-4 text-brand-300" />}
        <p className="flex-1 text-sm font-semibold text-white">Order #{order.id}</p>
        <span className="text-[11px] text-shade-500">{new Date(order.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
      </div>
      {order.status === "cancelled" ? (
        <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-200">Cancelled</p>
      ) : (
        <ol className="grid grid-cols-4 gap-1" aria-label={`Status: ${order.status}`}>
          {STEPS.map((name, index) => (
            <li key={name} className="space-y-1 text-center">
              <span className={cn("block h-1.5 rounded-full", index <= step ? "bg-emerald-400" : "bg-shade-700")} />
              <span className={cn("flex items-center justify-center gap-0.5 text-[10px] capitalize", index <= step ? "text-emerald-200" : "text-shade-500")}>
                {index < step && <Check className="size-3" />}
                {name}
              </span>
            </li>
          ))}
        </ol>
      )}
      {(order.status === "shipped" || (order.status === "packed" && order.deliveryBy === "msgmart")) && <RiderTrack orderId={order.id} />}
      <ul className="space-y-1 text-xs text-shade-300">
        {order.lines.map((line, index) => (
          <li key={`${line.productId}-${index}`} className="flex gap-2">
            <span aria-hidden>{line.emoji}</span>
            <span className="min-w-0 flex-1 truncate">{line.qty} × {line.name}{line.variant ? ` (${line.variant})` : ""}</span>
            <span>{money(line.price * line.qty)}</span>
            {/* Only what has arrived can be reviewed. */}
            {order.status === "delivered" && (
              <button type="button" onClick={() => onRate(line.productId)} aria-label={`Rate ${line.name}`} className="flex shrink-0 items-center gap-0.5 text-brand-300 hover:text-brand-200">
                <Star className="size-3" /> Rate
              </button>
            )}
          </li>
        ))}
      </ul>
      {order.discount > 0 && (
        <p className="flex justify-between text-xs text-emerald-300">
          <span>Coupon {order.coupon}</span>
          <span>- {money(order.discount)}</span>
        </p>
      )}
      <p className="flex justify-between border-t border-shade-800 pt-2 text-sm font-bold text-white">
        <span>Total{order.deliveryFee || order.cardFee ? ` (${[order.deliveryFee ? `delivery ${money(order.deliveryFee)}` : "", order.cardFee ? `card charges ${money(order.cardFee)}` : ""].filter(Boolean).join(", ")})` : ""}</span>
        <span>{money(order.total)}</span>
      </p>
      {order.split && <p className="text-[11px] text-brand-200">Group order · split between {order.split.length} {order.split.length === 1 ? "person" : "people"}</p>}
      <p className="text-[11px] text-shade-500">{order.paymentMethod === "card" ? "Paid by card" : advance ? `Cash on delivery, ${money(advance)} advance by card` : "Cash on delivery"} · {order.deliveryBy === "pickup" ? `You pick it up: ${order.address.replace(/^Pickup: /, "")}` : `Deliver to ${order.customerName}, ${order.address}, ${order.city}`}</p>
      {order.slotFrom && order.slotTo && order.status !== "cancelled" && order.status !== "delivered" && (
        <p className="text-[11px] text-sky-300">Delivery time: {new Date(order.slotFrom).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })} to {new Date(order.slotTo).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
      )}
      {order.holdUntil && order.status === "placed" && new Date(order.holdUntil).getTime() > now && (
        <p className="text-[11px] text-amber-300">The shop is closed now and starts on your order when it opens, {new Date(order.holdUntil).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}.</p>
      )}
      {order.refusedAt && order.refuseKind === "item" && <p className="text-[11px] text-amber-300">Cancelled at the door: the item was wrong or damaged when the parcel was opened. This does not count against your cash on delivery.</p>}
      {order.refusedAt && order.refuseKind !== "item" && !order.refusalVoided && <p className="text-[11px] text-rose-300">Marked as refused at the door. If this is not true, report a problem so MsgMart can fix it.</p>}
      {order.status === "shipped" && order.doorCode && order.deliveryBy === "msgmart" && <p className="text-[11px] text-sky-300">The MsgMart rider will ask you to open the parcel and check the item in front of them before you take it.</p>}
      {order.status === "shipped" && order.doorCode && order.deliveryBy === "shop" && <p className="text-[11px] text-sky-300">If the item is wrong or damaged when you open the parcel, tell the seller: the order is cancelled and it does not count against you.</p>}
      {order.doorCode && order.status === "shipped" && (
        <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
          Your delivery code: <b className="font-mono text-lg tracking-[0.3em]">{order.doorCode}</b>. Tell it to the rider (or the seller) only when you are holding the parcel. Never give it before.
        </p>
      )}
      {order.courier && order.status !== "cancelled" && (
        <p className="flex flex-wrap items-center gap-1.5 rounded-lg border border-brand-500/30 bg-brand-500/10 px-2 py-1.5 text-[11px] text-brand-100">
          <span>Sent with <b>{order.courier}</b>{order.trackingNo ? <> · tracking <b className="font-mono">{order.trackingNo}</b></> : null}</span>
          {order.trackingNo && (
            <button type="button" className="underline" onClick={() => void navigator.clipboard?.writeText(order.trackingNo ?? "")}>Copy</button>
          )}
          {order.trackingNo && <span className="w-full text-shade-400">Track it on {order.courier}&apos;s website or app with this number.</span>}
        </p>
      )}
      {order.packingAt && <PackingVideo orderId={order.id} tag={order.packingTag ?? ""} />}
      {order.status === "delivered" && order.receivedBy && (
        <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
          Delivered{order.deliveredAt ? ` on ${new Date(order.deliveredAt).toLocaleString()}` : ""}. Parcel taken by <b>{order.receivedBy}</b>, as written by the rider.
        </p>
      )}
      {/* The video is added inside "Report a problem". Out here only a saved one shows, to watch or delete, and not while the report form (which then holds it) is open. */}
      {order.status !== "cancelled" && videoAt && !reporting && <Unboxing order={order} savedAt={videoAt} onSaved={setVideoAt} keep={reported} />}
      {(order.status === "delivered" || order.returnRequest) && (
        <ReportProblem
          order={order}
          hasVideo={Boolean(videoAt)}
          uploading={uploading}
          video={<Unboxing order={order} savedAt={videoAt} onSaved={setVideoAt} keep={reported} onBusy={setUploading} />}
          onReported={() => setReported(true)}
          onOpenChange={setReporting}
        />
      )}
      {dueOnline > 0 && (
        <div className="space-y-1.5">
          <p className={cn("text-xs", paid ? "text-emerald-300" : "text-amber-300")}>{advance ? (paid ? `Advance paid. Pay ${money(order.total - dueOnline)} in cash at the door.` : "The shop sends it once you pay the advance") : paid ? "Paid by card" : "Waiting for your card payment"}</p>
          {unpaidCard && (
            <Button type="button" onClick={() => void payNow()} disabled={paying} className="h-9 w-full rounded-full bg-brand-600 text-xs text-white hover:bg-brand-500">
              {paying ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <CreditCard className="mr-1.5 size-3.5" />} {paying ? "Opening payment…" : `${advance ? "Pay advance" : "Pay now"} · ${money(dueOnline)}`}
            </Button>
          )}
          {payNote && <p role="alert" className="text-xs text-rose-300">{payNote}</p>}
        </div>
      )}
      {cancellable && order.deliveryBy === "msgmart" && <p className="text-[11px] text-shade-400">Want to cancel? Do it now: once a rider takes the order it cannot be stopped.</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => onAgain(order)} className="h-8 flex-1 rounded-full border-shade-700 text-xs text-shade-200">
          <RotateCcw className="mr-1.5 size-3.5" /> Order again
        </Button>
        {cancellable && (
          <Button type="button" variant="outline" onClick={() => (asking ? onCancel(order) : setAsking(true))} className="h-8 flex-1 rounded-full border-rose-500/40 bg-transparent text-xs text-rose-300 hover:bg-rose-500/10">
            {asking ? "Tap again to cancel" : "Cancel order"}
          </Button>
        )}
      </div>
      {(order.doorCheck === "asked" || doorStep === "done") && (
        <div role="alert" className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">
          {doorStep === "done" ? (
            <p>{doorNote}</p>
          ) : (
            <>
              <p className="font-semibold">MsgMart AI: did you get your parcel?</p>
              <p>The delivery code was typed wrong too many times at your door. Is the rider with you now?</p>
              {doorStep === "code" ? (
                <div className="space-y-2">
                  <label className="block">Type the delivery code shown in this order (your 4 digits):</label>
                  <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-center text-lg tracking-[0.5em] text-white" inputMode="numeric" maxLength={6} value={doorCode} onChange={(event) => setDoorCode(event.target.value.replace(/\D/g, ""))} />
                  <Button type="button" className="h-9 w-full rounded-full bg-emerald-600 text-xs text-white hover:bg-emerald-500" disabled={doorBusy || doorCode.length < 4} onClick={() => void doorAnswer("here")}>
                    {doorBusy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />} Confirm delivery
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button type="button" className="h-9 flex-1 rounded-full bg-emerald-600 text-xs text-white hover:bg-emerald-500" onClick={() => setDoorStep("code")}>Yes, the rider is here</Button>
                  <Button type="button" variant="outline" className="h-9 flex-1 rounded-full text-xs" disabled={doorBusy} onClick={() => void doorAnswer("missing")}>
                    {doorBusy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />} No, not yet
                  </Button>
                </div>
              )}
              {doorNote && <p className="text-rose-300">{doorNote}</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** The seller's own video of packing the parcel, if they made one. */
function PackingVideo({ orderId, tag }: { orderId: number; tag: string }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  async function open() {
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(`/api/store/orders/${orderId}/packing-video`, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
      if (!response.ok) throw new Error("The video could not be opened.");
      setUrl(URL.createObjectURL(await response.blob()));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The video could not be opened.");
    }
    setBusy(false);
  }
  return (
    <div className="space-y-1 rounded-xl border border-shade-700 p-2 text-xs text-shade-300">
      <p>The seller filmed packing this parcel{tag ? <> · code <span className="font-mono">{tag}</span></> : null}.</p>
      {url ? <video src={url} controls playsInline className="max-h-64 w-full rounded-lg bg-black" /> : <button type="button" disabled={busy} onClick={() => void open()} className="text-brand-300 underline">{busy ? "Opening…" : "Watch the packing video"}</button>}
      {error && <p role="alert" className="text-rose-300">{error}</p>}
    </div>
  );
}
