"use client";

// Filming the parcel being opened, kept with the order in case something is wrong.
// It is recorded in the app (never picked from the gallery) with MsgMart's mark and a one-time code on the picture.
import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, Play, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VideoRecorder } from "@/components/store/VideoRecorder";
import { getAccessToken } from "@/lib/session";
import { storeApi, type StoreOrder } from "@/lib/store";
import { uploadVideo } from "@/lib/video-upload";

/** The order card keeps the video's time, so a problem report can tell when there is one. */
export function Unboxing({ order, savedAt, onSaved, keep, onBusy }: { order: StoreOrder; savedAt: string | null; onSaved: (at: string | null) => void; keep?: boolean; onBusy?: (busy: boolean) => void }) {
  const setSavedAt = onSaved;
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  /** The code on the saved video, shown so it can be read off and checked. */
  const [tag, setTag] = useState(order.unboxingTag ?? "");
  const path = `/api/store/orders/${order.id}/unboxing`;
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not work.");
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  async function request(init?: RequestInit) {
    const response = await apiFetch(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${getAccessToken()}` } });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      throw new Error(data.message ?? "The video could not be reached.");
    }
    return response;
  }

  if (!savedAt) {
    return (
      <VideoRecorder
        label="Record parcel opening video"
        who="Parcel opening"
        hint="Start before cutting the seal. It is your proof if the item is wrong or broken."
        getTag={async () => (await storeApi<{ tag: string }>(`orders/${order.id}/video-tag`, {})).tag}
        upload={async (video, type, code, onProgress) => {
          const saved = await uploadVideo<{ unboxingAt: string; tag: string }>(path, video, type, code, onProgress);
          setTag(saved.tag);
          setSavedAt(saved.unboxingAt);
        }}
      />
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2">
      <p className="flex items-center gap-1.5 text-[11px] text-emerald-200">
        <Video className="size-3.5" />
        <span className="flex-1">Parcel video uploaded {new Date(savedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
        {/* Kept once a problem is reported: it is the proof. */}
        {!keep && <button
          type="button"
          disabled={busy}
          aria-label={asking ? "Tap again to delete the video" : "Delete the video"}
          onClick={() => {
            if (!asking) return setAsking(true);
            void run(async () => {
              await storeApi(`orders/${order.id}/unboxing`, undefined, "DELETE");
              setSavedAt(null);
              setUrl("");
              setAsking(false);
            });
          }}
          className="flex items-center gap-1 text-rose-300"
        >
          <Trash2 className="size-3.5" /> {asking && "Tap again"}
        </button>}
      </p>
      {tag && <p className="flex items-center gap-1 text-[11px] text-emerald-300"><BadgeCheck className="size-3.5" /> Recorded in MsgMart · code <span className="font-mono">{tag}</span></p>}
      {url ? (
        <video src={url} controls playsInline className="max-h-64 w-full rounded-lg bg-black" />
      ) : (
        <Button type="button" variant="outline" size="xs" disabled={busy} onClick={() => void run(async () => setUrl(URL.createObjectURL(await (await request()).blob())))} className="w-full border-emerald-500/40 text-emerald-200">
          {busy ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Play className="mr-1.5 size-3.5" />} Watch
        </Button>
      )}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}
