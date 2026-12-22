"use client";

// A delivered parcel that was wrong, broken or short: the buyer reports it with
// their parcel video, and the store's staff answer.
import { useState, type ReactNode } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { storeApi, type ReturnReason, type ReturnRequest, type StoreOrder } from "@/lib/store";
import { cn } from "@/lib/utils";

const DAYS = 7;
const REASONS: Array<[ReturnReason, string]> = [
  ["wrong", "Wrong item"],
  ["broken", "Broken or damaged"],
  ["missing", "Something missing"],
  ["other", "Other"],
  ["unreceived", "I did not receive it"],
];
const STATE_TEXT = { open: "Waiting for the store", approved: "Approved", rejected: "Not approved" };

export function ReportProblem({ order, hasVideo, uploading = false, video, onReported, onOpenChange }: {
  order: StoreOrder;
  hasVideo: boolean;
  /** The video is still going up: the report cannot be sent yet. */
  uploading?: boolean;
  /** The parcel video: its upload button (with progress) while there is none, and the saved one after. */
  video: ReactNode;
  onReported: () => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [sent, setRequest] = useState<ReturnRequest | null>(null);
  // The order's own copy carries the store's decision, so it wins once it arrives.
  const request = order.returnRequest ?? sent;
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const [reason, setReason] = useState<ReturnReason>("broken");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const now = useNow();
  const needsVideo = reason !== "unreceived";

  if (request) {
    return (
      <div className={cn("space-y-1 rounded-xl border p-2 text-[11px]", request.state === "approved" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200" : request.state === "rejected" ? "border-rose-500/30 bg-rose-500/5 text-rose-200" : "border-amber-500/30 bg-amber-500/5 text-amber-200")}>
        <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="size-3.5" /> Problem reported · {STATE_TEXT[request.state]}</p>
        {request.reply && <p className="text-shade-200">{request.reply}</p>}
        {request.state === "approved" && <p className="text-shade-200">To send the item back, post it to the shop yourself (courier or in person) and keep the receipt. MsgMart&apos;s rider does not come back to collect returns.</p>}
      </div>
    );
  }

  const since = new Date(order.deliveredAt ?? order.createdAt).getTime();
  if (!now || now - since > DAYS * 24 * 60 * 60 * 1000) return null;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-full border border-amber-500/40 text-xs text-amber-200 hover:bg-amber-500/10">
        <AlertTriangle className="size-3.5" /> Report a problem
      </button>
    );
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setRequest(await storeApi<ReturnRequest>(`orders/${order.id}/return`, { reason, note: note.trim() }));
      onReported();
      onOpenChange?.(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The report could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-2">
      <p className="text-[11px] font-semibold text-amber-100">1. What went wrong?</p>
      <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Problem">
        {REASONS.map(([value, label]) => (
          <button key={value} type="button" role="radio" aria-checked={reason === value} onClick={() => setReason(value)} className={cn("rounded-full border px-2 py-1 text-[11px]", reason === value ? "border-amber-400 bg-amber-500/20 text-amber-100" : "border-shade-700 text-shade-300")}>
            {label}
          </button>
        ))}
      </div>
      {/* A parcel that was received needs its opening video as proof. One that never came has nothing to film. */}
      {needsVideo ? (
        <>
          <p className="pt-1 text-[11px] font-semibold text-amber-100">2. Video of opening the parcel (required)</p>
          {!hasVideo && !uploading && <p className="text-[11px] text-shade-300">The store needs it to check the problem. Record it in the app while you open the parcel; a video from the gallery is not accepted.</p>}
          {video}
          {hasVideo && <p className="text-[11px] text-emerald-300">It is sent with your report as proof.</p>}
        </>
      ) : (
        <p className="rounded-lg bg-shade-900 px-2 py-1.5 text-[11px] text-shade-300">No video is needed when the parcel did not reach you. Tell the store what happened below.</p>
      )}
      <textarea required minLength={5} maxLength={500} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Tell the store what happened" aria-label="What happened" className="w-full rounded-xl border border-shade-700 bg-shade-950 px-3 py-2 text-xs text-white placeholder:text-shade-500" />
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={uploading} onClick={() => setOpen(false)} className="h-8 flex-1 rounded-full border-shade-700 bg-transparent text-xs text-shade-300">Back</Button>
        <Button type="submit" disabled={busy || uploading || (needsVideo && !hasVideo) || note.trim().length < 5} className="h-8 flex-1 rounded-full bg-amber-600 text-xs text-white hover:bg-amber-500">
          {busy && <Loader2 className="mr-1 size-3.5 animate-spin" />} {uploading ? "Uploading video…" : !needsVideo || hasVideo ? "Send report" : "Record the video first"}
        </Button>
      </div>
    </form>
  );
}
