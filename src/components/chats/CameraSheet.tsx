"use client";
/* eslint-disable @next/next/no-img-element -- local blobs and base64 thumbnails, which the Next image optimiser cannot read */

// The chat camera, like WhatsApp's: live picture, a round shutter, the latest pictures of the phone
// below it, and a pull-up to see more of them. A chosen picture is looked at first, then sent.
import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Media } from "@capacitor-community/media";
import { Check, ChevronUp, ImagePlus, Loader2, RefreshCw, RotateCcw, X } from "lucide-react";

interface Tile {
  id: string;
  src: string;
  video: boolean;
}

const dataSrc = (data: string) => (data.startsWith("data:") ? data : `data:image/jpeg;base64,${data}`);
const mimeOf = (path: string, fallback: string) => {
  const ext = path.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  const known: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", mp4: "video/mp4", mov: "video/quicktime", "3gp": "video/3gpp", webm: "video/webm" };
  return known[ext] ?? fallback;
};

export function CameraSheet({ onFile, onClose }: { onFile: (file: File) => void; onClose: () => void }) {
  const native = Capacitor.isNativePlatform();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [error, setError] = useState("");
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ file: File; url: string } | null>(null);

  // The live picture from the chosen camera.
  useEffect(() => {
    if (review) return;
    let active = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing }, audio: false })
      .then((next) => {
        if (!active) return next.getTracks().forEach((track) => track.stop());
        stream.current = next;
        if (video.current) video.current.srcObject = next;
        setError("");
      })
      .catch(() => active && setError("Allow the camera to take photos."));
    return () => {
      active = false;
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
    };
  }, [facing, review]);

  // The latest pictures of the phone: a few for the strip, many once it is pulled up.
  const loadGallery = useCallback(async (quantity: number) => {
    if (!native) return;
    setLoadingGallery(true);
    try {
      const { medias } = await Media.getMedias({ quantity, thumbnailWidth: 240, thumbnailHeight: 240, thumbnailQuality: 70, types: "all", sort: [{ key: "creationDate", ascending: false }] });
      setTiles(medias.map((media) => ({ id: media.identifier, src: dataSrc(media.data), video: typeof media.duration === "number" && media.duration > 0 })));
    } catch {
      // Without permission the strip stays empty and the shutter still works.
    } finally {
      setLoadingGallery(false);
    }
  }, [native]);
  useEffect(() => {
    if (!native) return;
    let active = true;
    Media.getMedias({ quantity: 24, thumbnailWidth: 240, thumbnailHeight: 240, thumbnailQuality: 70, types: "all", sort: [{ key: "creationDate", ascending: false }] })
      .then(({ medias }) => active && setTiles(medias.map((media) => ({ id: media.identifier, src: dataSrc(media.data), video: typeof media.duration === "number" && media.duration > 0 }))))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [native]);

  function look(file: File) {
    setReview({ file, url: URL.createObjectURL(file) });
  }

  function snap() {
    const element = video.current;
    if (!element || !element.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    canvas.getContext("2d")!.drawImage(element, 0, 0);
    canvas.toBlob((blob) => blob && look(new File([blob], `Photo ${Date.now()}.jpg`, { type: "image/jpeg" })), "image/jpeg", 0.9);
  }

  async function choose(tile: Tile) {
    setBusy(true);
    try {
      const { path } = await Media.getMediaByIdentifier({ identifier: tile.id });
      const blob = await (await fetch(Capacitor.convertFileSrc(path))).blob();
      const type = mimeOf(path, tile.video ? "video/mp4" : "image/jpeg");
      look(new File([blob], path.split("/").pop() ?? (tile.video ? "Video.mp4" : "Photo.jpg"), { type }));
      setExpanded(false);
    } catch {
      setError("That picture could not be opened.");
    } finally {
      setBusy(false);
    }
  }

  function leaveReview() {
    if (review) URL.revokeObjectURL(review.url);
    setReview(null);
  }

  if (review) {
    const isVideo = review.file.type.startsWith("video/");
    return (
      <div role="dialog" aria-label="Send this picture" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
        <div className="flex h-14 items-center px-2">
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"><X className="size-5" /></button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center p-2">
          {isVideo ? <video src={review.url} controls playsInline className="max-h-full max-w-full" /> : (
            // A local blob, which the Next image optimiser cannot read.
            <img src={review.url} alt="Your picture" className="max-h-full max-w-full object-contain" />
          )}
        </div>
        <div className="flex items-center justify-between px-6 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={leaveReview} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm"><RotateCcw className="size-4" /> Retake</button>
          <button type="button" onClick={() => { onFile(review.file); onClose(); }} aria-label="Send" className="flex size-14 items-center justify-center rounded-full bg-brand-500 text-shade-950"><Check className="size-6" /></button>
        </div>
      </div>
    );
  }

  return (
    <div role="dialog" aria-label="Camera" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="relative min-h-0 flex-1">
        <video ref={video} autoPlay playsInline muted className="size-full object-cover" />
        {error && <p role="alert" className="absolute inset-x-6 top-1/3 text-center text-sm text-white/80">{error}</p>}
        <button type="button" onClick={onClose} aria-label="Close camera" className="absolute top-3 left-3 flex size-10 items-center justify-center rounded-full bg-black/40"><X className="size-5" /></button>
        <button type="button" onClick={() => setFacing(facing === "environment" ? "user" : "environment")} aria-label="Switch camera" className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-black/40"><RefreshCw className="size-5" /></button>
      </div>

      <div className="relative bg-black/80 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2 px-3 pt-2">
          {native ? (
            <button type="button" onClick={() => { setExpanded(true); void loadGallery(120); }} className="mx-auto flex items-center gap-1 text-xs text-white/80" aria-label="Open the gallery"><ChevronUp className="size-4" /> Gallery</button>
          ) : (
            <button type="button" onClick={() => picker.current?.click()} className="mx-auto flex items-center gap-1 text-xs text-white/80"><ImagePlus className="size-4" /> Choose a picture</button>
          )}
        </div>
        {native && tiles.length > 0 && (
          <div className="flex gap-1 overflow-x-auto px-2 pt-2">
            {tiles.slice(0, 24).map((tile) => (
              <button key={tile.id} type="button" onClick={() => void choose(tile)} aria-label="Pick this picture" className="relative size-16 shrink-0 overflow-hidden rounded-md bg-shade-800">
                <img src={tile.src} alt="" className="size-full object-cover" />
                {tile.video && <span className="absolute right-0.5 bottom-0.5 rounded bg-black/60 px-1 text-[9px]">▶</span>}
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-center py-3">
          <button type="button" onClick={snap} aria-label="Take a photo" className="flex size-[4.5rem] items-center justify-center rounded-full border-4 border-white"><span className="size-14 rounded-full bg-white" /></button>
        </div>
        <input ref={picker} type="file" accept="image/*,video/*" className="hidden" aria-label="Choose a picture" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) look(file);
        }} />
      </div>

      {expanded && (
        <div role="dialog" aria-label="Gallery" className="absolute inset-x-0 bottom-0 z-10 flex h-[78%] flex-col rounded-t-2xl bg-shade-950">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm font-medium">Recent</span>
            <button type="button" onClick={() => setExpanded(false)} aria-label="Close the gallery" className="flex size-8 items-center justify-center rounded-full hover:bg-white/10"><X className="size-4" /></button>
          </div>
          <div className="grid flex-1 grid-cols-3 content-start gap-0.5 overflow-y-auto">
            {tiles.map((tile) => (
              <button key={tile.id} type="button" onClick={() => void choose(tile)} aria-label="Pick this picture" className="relative aspect-square bg-shade-800">
                <img src={tile.src} alt="" className="size-full object-cover" />
                {tile.video && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-[10px]">▶</span>}
              </button>
            ))}
            {loadingGallery && <span className="col-span-3 flex justify-center p-4"><Loader2 className="size-5 animate-spin" /></span>}
            {!loadingGallery && tiles.length === 0 && <p className="col-span-3 p-6 text-center text-sm text-white/60">Allow photo access to see your pictures here.</p>}
          </div>
        </div>
      )}
      {busy && <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40"><Loader2 className="size-7 animate-spin" /></div>}
    </div>
  );
}
