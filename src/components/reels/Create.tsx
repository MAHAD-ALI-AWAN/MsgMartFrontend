"use client";

// "New reel": pick or record a video, watch it, write a caption, share.
import { getCountry } from "@/lib/country";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Clapperboard, Images, Loader2, Video, X } from "lucide-react";
import { BLANK_POSTER } from "@/components/reels/Skeleton";
import { hasStudio, studioVideo } from "@/lib/reel-studio";
import { MAX_REEL_BYTES, MAX_REEL_SECONDS, postReel, promotableProducts, videoLength, type PromotableProduct } from "@/lib/reels";

export function Create({ onClose, onShared }: { onClose: () => void; onShared: () => void }) {
  const [picked, setPicked] = useState<{ file: File; url: string; seconds: number } | null>(null);
  const [caption, setCaption] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [preparing, setPreparing] = useState("");
  const [products, setProducts] = useState<PromotableProduct[]>([]);
  const [productId, setProductId] = useState(0);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const url = picked?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked?.url]);

  // Without any, the choice is simply not shown.
  useEffect(() => {
    promotableProducts().then(setProducts, () => undefined);
  }, []);

  const chosen = products.find((product) => product.id === productId);

  // The phone's back button does what the arrow at the top does; while sharing, nothing.
  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (note) return;
      if (picked) setPicked(null);
      else onClose();
    };
    // Capture, so this runs before the page's own back handling.
    window.addEventListener("msgmart:back", back, true);
    return () => window.removeEventListener("msgmart:back", back, true);
  });

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const seconds = await videoLength(file);
      if (seconds > MAX_REEL_SECONDS + 1) throw new Error(`A reel can be up to ${MAX_REEL_SECONDS} seconds. This one is ${Math.round(seconds)}.`);
      if (file.size > MAX_REEL_BYTES) throw new Error(`That video is ${Math.round(file.size / 1024 / 1024)} MB. Choose one under 55 MB (a shorter one, or recorded at a lower quality).`);
      setPicked({ file, url: URL.createObjectURL(file), seconds });
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  /** In the Android app, the phone records or compresses the video itself. */
  async function studio(from: "record" | "pick") {
    setError("");
    try {
      const video = await studioVideo(from, (percent) => setPreparing(`Compressing... ${percent}%`));
      if (!video) return;
      if (video.file.size > MAX_REEL_BYTES) throw new Error("That video is over 55 MB. Choose a shorter one.");
      setPicked({ ...video, url: URL.createObjectURL(video.file) });
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setPreparing("");
    }
  }

  async function share() {
    if (!picked || note) return;
    setError("");
    try {
      setNote("Sharing... keep this screen open");
      await postReel(picked.file, { caption: caption.trim(), seconds: picked.seconds, productId: productId || undefined });
      onShared();
    } catch (problem) {
      setError((problem as Error).message);
      setNote("");
    }
  }

  return (
    <div role="dialog" aria-label="New reel" className="absolute inset-0 z-40 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="relative flex h-12 shrink-0 items-center justify-center border-b border-white/10">
        <button type="button" disabled={Boolean(note)} onClick={() => (picked ? setPicked(null) : onClose())} aria-label={picked ? "Back" : "Close"} className="absolute left-3 disabled:opacity-40">
          {picked ? <ChevronLeft className="size-7" /> : <X className="size-7" />}
        </button>
        <p className="font-semibold">New reel</p>
      </header>

      <input ref={gallery} type="file" accept="video/*" className="sr-only" aria-label="Choose a video" onChange={(event) => void choose(event)} />
      <input ref={camera} type="file" accept="video/*" capture="environment" className="sr-only" aria-label="Record a video" onChange={(event) => void choose(event)} />

      {preparing ? (
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4">
          <Loader2 className="size-10 animate-spin" />
          <p className="text-sm">{preparing}</p>
        </div>
      ) : !picked ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <span className="flex size-24 items-center justify-center rounded-full border-2 border-white">
            <Clapperboard className="size-11" />
          </span>
          <p className="text-xl font-light">Share a video of up to {MAX_REEL_SECONDS} seconds</p>
          <button type="button" onClick={() => (hasStudio() ? void studio("pick") : gallery.current?.click())} className="flex w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-[#0095f6] py-3 text-sm font-semibold">
            <Images className="size-5" /> Select from phone
          </button>
          <button type="button" onClick={() => (hasStudio() ? void studio("record") : camera.current?.click())} className="flex w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-neutral-800 py-3 text-sm font-semibold">
            <Video className="size-5" /> Record video
          </button>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
            <video src={picked.url} poster={BLANK_POSTER} autoPlay loop muted playsInline className="mx-auto aspect-[9/16] min-h-0 flex-1 rounded-xl bg-neutral-900 object-cover" />
            <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={140} rows={2} disabled={Boolean(note)} placeholder="Write a caption..." className="shrink-0 resize-none border-b border-white/15 bg-transparent pb-2 text-base outline-none placeholder:text-neutral-500" />
            {products.length > 0 && (
              <label className="block shrink-0 space-y-1 text-sm">
                <span className="font-semibold">Add a product and earn</span>
                <select value={productId} onChange={(event) => setProductId(Number(event.target.value))} disabled={Boolean(note)} className="w-full rounded-lg border border-white/15 bg-neutral-900 px-3 py-2">
                  <option value={0}>No product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.shop}) · earn {getCountry().currency} {product.earn.toLocaleString("en-US")}
                    </option>
                  ))}
                </select>
                {chosen && <span className="block text-xs text-emerald-400">You earn {chosen.percent}% each time someone buys it from your reel.</span>}
              </label>
            )}
            <p className="shrink-0 text-xs text-neutral-500">Everyone on MsgMart can see this reel, with your profile name.</p>
            {error && <p role="alert" className="shrink-0 text-sm text-rose-300">{error}</p>}
          </div>
          <div className="shrink-0 p-4 pt-0">
            <button type="button" onClick={() => void share()} disabled={Boolean(note)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0095f6] py-3 text-sm font-semibold disabled:opacity-60">
              {note && <Loader2 className="size-4 animate-spin" />}
              {note || "Share"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
