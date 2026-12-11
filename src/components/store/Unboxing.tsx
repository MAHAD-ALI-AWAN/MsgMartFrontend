"use client";

// Filming the parcel being opened, kept with the order in case something is wrong.
import { useEffect, useRef, useState } from "react";
import { Loader2, Play, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { backendPath } from "@/lib/direct-api";
import { getAccessToken } from "@/lib/session";
import { storeApi, type StoreOrder } from "@/lib/store";

const MAX_MB = 60;

/** The video's type, which some phones leave empty: then it is read from the file's name. */
function typeOf(file: File) {
  if (file.type.startsWith("video/")) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ext === "mov" ? "video/quicktime" : ext === "webm" ? "video/webm" : ext === "3gp" ? "video/3gpp" : "video/mp4";
}

const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

/**
 * Sends the video and reports how much has gone. Unlike fetch, a request of this kind can
 * say how far it is, and the phone reads the file as it goes instead of holding all of it.
 */
function sendVideo(path: string, file: File, onProgress: (sent: number, total: number) => void) {
  // The phone app has no Next.js server, so it calls the backend itself.
  const url = process.env.NEXT_PUBLIC_DIRECT_API === "1" ? (backendPath(path, "POST") ?? path) : path;
  return new Promise<{ unboxingAt: string }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.setRequestHeader("Authorization", `Bearer ${getAccessToken()}`);
    request.setRequestHeader("Content-Type", typeOf(file));
    request.upload.onprogress = (event) => onProgress(event.loaded, event.lengthComputable ? event.total : file.size);
    request.onload = () => {
      let data: { message?: string | string[]; unboxingAt?: string } = {};
      try {
        data = JSON.parse(request.responseText);
      } catch {
        // An answer that is not JSON is treated like any failure below.
      }
      if (request.status >= 200 && request.status < 300 && data.unboxingAt) return resolve({ unboxingAt: data.unboxingAt });
      const reason = [data.message].flat().filter(Boolean).join(". ");
      reject(new Error(request.status === 401 ? "Please sign in again." : request.status === 413 ? `The video is over ${MAX_MB} MB. Record a shorter one.` : reason || "The video could not be uploaded."));
    };
    request.onerror = () => reject(new Error("The video did not reach us. Check your internet and try again."));
    request.ontimeout = () => reject(new Error("The upload took too long. Check your internet and try again."));
    request.onabort = () => reject(new Error("The upload was stopped."));
    request.send(file);
  });
}

/** The order card keeps the video's time, so a problem report can tell when there is one. */
export function Unboxing({ order, savedAt, onSaved, keep, onBusy }: { order: StoreOrder; savedAt: string | null; onSaved: (at: string | null) => void; keep?: boolean; onBusy?: (busy: boolean) => void }) {
  const setSavedAt = onSaved;
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  /** How much of the video has gone, while it is being sent. */
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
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
      setProgress(null);
      onBusy?.(false);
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
      setProgress({ sent: 0, total: file.size });
      const result = await sendVideo(path, file, (sent, total) => setProgress({ sent, total }));
      setSavedAt(result.unboxingAt);
    });

  if (!savedAt) {
    const percent = progress && progress.total ? Math.min(100, Math.round((progress.sent / progress.total) * 100)) : 0;
    return (
      <div className="space-y-1.5">
        <label className={`relative flex h-9 items-center justify-center gap-1.5 rounded-full border border-brand-500/50 text-xs text-brand-200 focus-within:ring-1 focus-within:ring-brand-400 ${busy ? "cursor-wait opacity-80" : "cursor-pointer"}`}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Video className="size-3.5" />}
          {busy ? `Uploading video… ${percent}%` : "Add parcel opening video"}
          <input
            ref={picker}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/3gpp"
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Cleared only when the upload is over, so the phone keeps the file readable meanwhile.
              if (file) void upload(file).finally(() => { if (picker.current) picker.current.value = ""; });
            }}
          />
        </label>
        {busy && progress && (
          <div className="space-y-1" role="status" aria-live="polite">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-shade-800" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Video upload">
              <div className="h-full rounded-full bg-brand-500 transition-[width] duration-200" style={{ width: `${percent}%` }} />
            </div>
            <p className="text-center text-[11px] text-shade-300">
              {megabytes(progress.sent)} of {megabytes(progress.total)} MB sent. Please keep the app open until it finishes.
            </p>
          </div>
        )}
        {!busy && <p className="text-center text-[10px] text-shade-500">Start before cutting the seal. It is your proof if the item is wrong or broken. Up to {MAX_MB} MB.</p>}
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
