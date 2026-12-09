"use client";

// Filming the parcel being opened, kept with the order in case something is wrong.
import { useEffect, useState } from "react";
import { Loader2, Play, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/session";
import { storeApi, type StoreOrder } from "@/lib/store";

const MAX_MB = 60;

/** The order card keeps the video's time, so a problem report can tell when there is one. */
export function Unboxing({ order, savedAt, onSaved, keep }: { order: StoreOrder; savedAt: string | null; onSaved: (at: string | null) => void; keep?: boolean }) {
  const setSavedAt = onSaved;
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const path = `/api/store/orders/${order.id}/unboxing`;
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  async function request(init?: RequestInit) {
    const response = await fetch(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${getAccessToken()}` } });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      throw new Error(data.message ?? "The video could not be reached.");
    }
    return response;
  }

  const upload = (file: File) =>
    run(async () => {
      if (file.size > MAX_MB * 1024 * 1024) throw new Error(`The video is over ${MAX_MB} MB. Record a shorter one.`);
      const response = await request({ method: "POST", headers: { "Content-Type": file.type }, body: file });
      setSavedAt(((await response.json()) as { unboxingAt: string }).unboxingAt);
    });

  if (!savedAt) {
    return (
      <div className="space-y-1">
        <label className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-brand-500/50 text-xs text-brand-200 focus-within:ring-1 focus-within:ring-brand-500 hover:bg-brand-500/10">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Video className="size-3.5" />}
          {busy ? "Uploading..." : "Film opening the parcel"}
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/3gpp"
            capture="environment"
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
        <p className="text-center text-[10px] text-shade-500">Start before cutting the seal. It is your proof if the item is wrong or broken.</p>
        {error && <p role="alert" className="text-center text-xs text-rose-300">{error}</p>}
      </div>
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
