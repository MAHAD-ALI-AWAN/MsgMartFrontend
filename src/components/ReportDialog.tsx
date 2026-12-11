"use client";

// "Report" for a shop, product, review, person, live video, reel or comment. MsgMart's owner reads these.
import { useState } from "react";
import { Flag } from "lucide-react";
import { storeApi } from "@/lib/store";

export type ReportKind = "shop" | "product" | "review" | "user" | "live" | "reel" | "comment";

const NAMES: Record<ReportKind, string> = { shop: "shop", product: "product", review: "review", user: "person", live: "live video", reel: "reel", comment: "comment" };

const REASONS = [
  ["fake", "Fake or counterfeit"],
  ["scam", "Scam or cheating"],
  ["abusive", "Abusive or harassing"],
  ["inappropriate", "Inappropriate or unsafe"],
  ["other", "Something else"],
] as const;

export function ReportDialog({ kind, targetId, onClose }: { kind: ReportKind; targetId: number; onClose: () => void }) {
  const [reason, setReason] = useState<(typeof REASONS)[number][0]>("fake");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"form" | "busy" | "done">("form");
  const [error, setError] = useState("");

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setState("busy");
    setError("");
    try {
      await storeApi("reports", { kind, targetId, reason, note: note.trim() || undefined });
      setState("done");
    } catch (problem) {
      setError((problem as Error).message);
      setState("form");
    }
  }

  return (
    <div role="dialog" aria-label="Report" className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <form onSubmit={send} onClick={(event) => event.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-2xl border border-shade-700 bg-shade-900 p-4 text-sm text-shade-100">
        <p className="flex items-center gap-2 font-semibold text-white"><Flag className="size-4 text-rose-300" /> Report this {NAMES[kind]}</p>
        {state === "done" ? (
          <>
            <p className="text-xs text-shade-300">Thank you. MsgMart will look at it. {kind === "live" ? "The host" : kind === "comment" ? "The writer" : kind === "reel" ? "The creator" : `The ${NAMES[kind]}`} is not told who reported it.</p>
            <button type="button" onClick={onClose} className="rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white">Close</button>
          </>
        ) : (
          <>
            <fieldset className="space-y-1">
              {REASONS.map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-xs">
                  <input type="radio" name="reason" checked={reason === value} onChange={() => setReason(value)} />
                  {label}
                </label>
              ))}
            </fieldset>
            <textarea className="h-20 w-full rounded-xl border border-shade-700 bg-shade-950/60 p-2 text-xs text-white" maxLength={300} placeholder="Tell us more (optional)" value={note} onChange={(event) => setNote(event.target.value)} />
            {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={state === "busy"} className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">{state === "busy" ? "Sending…" : "Send report"}</button>
              <button type="button" onClick={onClose} className="rounded-xl border border-shade-600 px-3 py-2 text-xs text-shade-200">Cancel</button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

/** A small "Report" text link that opens the dialog. */
export function ReportLink({ kind, targetId, className = "" }: { kind: ReportKind; targetId: number; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center gap-1 text-[10px] text-shade-500 hover:text-rose-300 ${className}`}>
        <Flag className="size-3" /> Report
      </button>
      {open && <ReportDialog kind={kind} targetId={targetId} onClose={() => setOpen(false)} />}
    </>
  );
}
