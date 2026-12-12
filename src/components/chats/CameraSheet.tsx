"use client";
/* eslint-disable @next/next/no-img-element -- local blobs and base64 thumbnails, which the Next image optimiser cannot read */

// The chat camera, like WhatsApp's: live picture, a round shutter, the latest pictures of the phone
// below it, and a pull-up to see more of them. A chosen picture is looked at first, then sent.
import { useCallback, useEffect, useRef, useState } from "react";
import { inBatch, newBatch } from "@/lib/album";
import { hasGallery, openPicture, recentPictures, type GalleryItem } from "@/lib/gallery";
import { Check, Images, ImagePlus, Loader2, RefreshCw, RotateCcw, X } from "lucide-react";

/** Height of the handle and the strip of latest pictures, and of the shutter row under it. */
const STRIP = 100;
const SHUTTER = 96;

/** What the gallery shows when there is nothing to show: why, and a way to try again. */
function EmptyGallery({ denied, loading, onAllow, compact }: { denied: boolean; loading: boolean; onAllow: () => void; compact?: boolean }) {
  if (compact) {
    return (
      <button type="button" onClick={onAllow} className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs text-white/80">
        <Images className="size-4" /> {denied ? "Allow photo access" : "No photos yet"}
      </button>
    );
  }
  return (
    <div className="col-span-3 flex flex-col items-center gap-3 px-8 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-white/10"><Images className="size-8 text-white/70" /></span>
      <p className="text-base font-medium text-white">{denied ? "Photo access is off" : "No photos yet"}</p>
      <p className="text-sm text-white/60">{denied ? "Let MsgMart see your photos and videos so you can pick them here." : "Photos and videos on your phone will appear here."}</p>
      {denied && (
        <>
          <button type="button" onClick={onAllow} disabled={loading} className="mt-1 rounded-full bg-brand-500 px-6 py-2.5 text-sm font-semibold text-shade-950 disabled:opacity-60">Allow access</button>
          <p className="text-xs text-white/40">Still off? Open your phone&apos;s Settings, then Apps, MsgMart, Permissions, and allow Photos and videos.</p>
        </>
      )}
    </div>
  );
}

const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function CameraSheet({ onFile, onClose }: { onFile: (file: File) => void; onClose: () => void }) {
  const native = hasGallery();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [error, setError] = useState("");
  const [tiles, setTiles] = useState<GalleryItem[]>([]);
  const [denied, setDenied] = useState(false);
  const [picked, setPicked] = useState<GalleryItem[]>([]);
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
        if (video.current) {
          video.current.srcObject = next;
          void video.current.play().catch(() => undefined);
        }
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
      setTiles(await recentPictures(quantity));
      setDenied(false);
    } catch {
      setDenied(true);
    } finally {
      setLoadingGallery(false);
    }
  }, [native]);
  useEffect(() => {
    if (!native) return;
    let active = true;
    recentPictures(24)
      .then((items) => active && setTiles(items))
      .catch(() => active && setDenied(true));
    return () => {
      active = false;
    };
  }, [native]);

  // The gallery sheet follows the finger and settles open or shut on release, as WhatsApp's does.
  const sheet = useRef<HTMLDivElement>(null);
  const shutter = useRef<HTMLDivElement>(null);
  const fetched = useRef(false);
  const [offset, setOffset] = useState<number | null>(null);
  // How far the sheet travels between resting on the strip and covering the screen.
  const travel = typeof window === "undefined" ? 400 : window.innerHeight * 0.78 - STRIP - SHUTTER;
  const lift = offset !== null ? Math.min(1, Math.max(0, 1 - offset / travel)) : expanded ? 1 : 0;
  const touch = useRef<{ x: number; y: number; base: number; height: number; last: number; time: number; speed: number; pos: number; axis: "" | "x" | "y" } | null>(null);

  function openGallery() {
    if (!fetched.current) {
      fetched.current = true;
      void loadGallery(120);
    }
    setExpanded(true);
  }

  const drag = {
    onTouchStart: (event: React.TouchEvent) => {
      const height = Math.max(1, (sheet.current?.offsetHeight ?? window.innerHeight * 0.78) - STRIP - (shutter.current?.offsetHeight ?? SHUTTER));
      const { clientX: x, clientY: y } = event.touches[0];
      touch.current = { x, y, base: expanded ? 0 : height, height, last: y, time: Date.now(), speed: 0, pos: expanded ? 0 : height, axis: "" };
    },
    onTouchMove: (event: React.TouchEvent) => {
      const t = touch.current;
      if (!t) return;
      const { clientX: x, clientY: y } = event.touches[0];
      if (!t.axis) {
        if (Math.abs(x - t.x) < 8 && Math.abs(y - t.y) < 8) return;
        t.axis = Math.abs(y - t.y) > Math.abs(x - t.x) ? "y" : "x";
        if (t.axis === "y" && !fetched.current) {
          fetched.current = true;
          void loadGallery(120);
        }
      }
      if (t.axis !== "y") return;
      const now = Date.now();
      t.speed = (y - t.last) / Math.max(1, now - t.time);
      t.last = y;
      t.time = now;
      t.pos = Math.min(t.height, Math.max(0, t.base + (y - t.y)));
      setOffset(t.pos);
    },
    onTouchEnd: () => {
      const t = touch.current;
      touch.current = null;
      if (!t || t.axis !== "y") return;
      // A quick flick decides by its direction, a slow drag by how far it got.
      setExpanded(Math.abs(t.speed) > 0.4 ? t.speed < 0 : t.pos < t.height / 2);
      setOffset(null);
    },
  };

  const isPicked = (tile: GalleryItem) => picked.some((item) => item.uri === tile.uri);
  const toggle = (tile: GalleryItem) => setPicked((list) => (list.some((item) => item.uri === tile.uri) ? list.filter((item) => item.uri !== tile.uri) : [...list, tile]));
  // With some already chosen a tap adds or removes; otherwise it opens that one picture.
  const tap = (tile: GalleryItem) => (picked.length ? toggle(tile) : void choose(tile));

  async function sendPicked() {
    setBusy(true);
    try {
      // Several at once are one album; one alone is just a picture.
      const batch = picked.length > 1 ? newBatch() : null;
      for (const tile of picked) {
        const file = await openPicture(tile);
        onFile(batch ? inBatch(file, batch) : file);
      }
      onClose();
    } catch {
      setError("Some pictures could not be opened.");
      setBusy(false);
    }
  }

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

  async function choose(tile: GalleryItem) {
    setBusy(true);
    try {
      look(await openPicture(tile));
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
    <div role="dialog" aria-label="Camera" className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-black text-white">
      <div className="relative min-h-0 flex-1">
        <video ref={video} autoPlay playsInline muted poster={BLANK} className="size-full bg-black object-cover" />
        {error && <p role="alert" className="absolute inset-x-6 top-1/3 text-center text-sm text-white/80">{error}</p>}
        <button type="button" onClick={onClose} aria-label="Close camera" className="absolute top-3 left-3 flex size-10 items-center justify-center rounded-full bg-black/40"><X className="size-5" /></button>
        <button type="button" onClick={() => setFacing(facing === "environment" ? "user" : "environment")} aria-label="Switch camera" className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-black/40"><RefreshCw className="size-5" /></button>
      </div>
      {/* Room for the strip and the shutter, which sit over it. */}
      <div aria-hidden="true" style={{ height: `calc(${native ? STRIP : 0}px + ${SHUTTER}px + env(safe-area-inset-bottom))` }} />

      {native && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setExpanded(false)}
            className="absolute inset-0 z-[9] bg-black"
            style={{ opacity: 0.6 * lift, pointerEvents: expanded && offset === null ? "auto" : "none", transition: offset !== null ? "none" : "opacity 300ms ease" }}
          />
          {/* One piece: the strip is its top edge, so dragging the strip up lifts the whole gallery. */}
          <div
            ref={sheet}
            role="dialog"
            aria-label="Gallery"
            className="absolute inset-x-0 bottom-0 z-10 flex h-[78%] flex-col rounded-t-2xl bg-shade-950"
            style={{
              transform: offset !== null ? `translateY(${offset}px)` : expanded ? "translateY(0px)" : `translateY(calc(100% - ${STRIP}px - ${SHUTTER}px - env(safe-area-inset-bottom)))`,
              transition: offset !== null ? "none" : "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div {...drag} style={{ touchAction: "pan-x", height: STRIP }} className="relative shrink-0">
              <button type="button" onClick={() => (expanded ? setExpanded(false) : openGallery())} aria-label={expanded ? "Close the gallery" : "Open the gallery"} className="absolute inset-x-0 top-0 flex h-7 items-start justify-center pt-2">
                <span className="h-1 w-10 rounded-full bg-white/40" />
              </button>
              <div className="absolute inset-x-0 top-7 flex gap-1 overflow-x-auto px-2" style={{ opacity: 1 - lift, pointerEvents: lift > 0.5 ? "none" : "auto" }}>
                {tiles.slice(0, 24).map((tile) => (
                  <button key={tile.uri} type="button" onClick={() => tap(tile)} aria-label="Pick this picture" className="relative size-16 shrink-0 overflow-hidden rounded-md bg-shade-800">
                    <img src={tile.thumb} alt="" className="size-full object-cover" />
                    <span role="checkbox" aria-checked={isPicked(tile)} aria-label="Select this picture" onClick={(event) => { event.stopPropagation(); toggle(tile); }} className={`absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full border-2 ${isPicked(tile) ? "border-brand-500 bg-brand-500 text-shade-950" : "border-white/80 bg-black/20"}`}>{isPicked(tile) && <Check className="size-3" />}</span>
                    {tile.video && <span className="absolute right-0.5 bottom-0.5 rounded bg-black/60 px-1 text-[9px]">▶</span>}
                  </button>
                ))}
                {tiles.length === 0 && <div className="px-2 py-3"><EmptyGallery compact denied={denied} loading={loadingGallery} onAllow={() => void loadGallery(120)} /></div>}
              </div>
              <div className="absolute inset-x-0 top-7 flex items-center justify-between px-4" style={{ opacity: lift, pointerEvents: lift > 0.5 ? "auto" : "none" }}>
                <span className="text-sm font-medium">Recent</span>
                <button type="button" onClick={() => setExpanded(false)} aria-label="Close the gallery" className="flex size-8 items-center justify-center rounded-full hover:bg-white/10"><X className="size-4" /></button>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-3 content-start gap-0.5 overflow-y-auto">
              {tiles.map((tile) => (
                <button key={tile.uri} type="button" onClick={() => tap(tile)} aria-label="Pick this picture" className="relative aspect-square bg-shade-800">
                  <img src={tile.thumb} alt="" className="size-full object-cover" />
                  <span role="checkbox" aria-checked={isPicked(tile)} aria-label="Select this picture" onClick={(event) => { event.stopPropagation(); toggle(tile); }} className={`absolute top-1 right-1 flex size-6 items-center justify-center rounded-full border-2 ${isPicked(tile) ? "border-brand-500 bg-brand-500 text-shade-950" : "border-white/80 bg-black/20"}`}>{isPicked(tile) && <Check className="size-3.5" />}</span>
                  {tile.video && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-[10px]">▶</span>}
                </button>
              ))}
              {loadingGallery && <span className="col-span-3 flex justify-center p-4"><Loader2 className="size-5 animate-spin" /></span>}
              {!loadingGallery && tiles.length === 0 && <EmptyGallery denied={denied} loading={loadingGallery} onAllow={() => void loadGallery(120)} />}
            </div>
          </div>
        </>
      )}

      {/* The shutter stays under the gallery and slips away as it rises. */}
      <div
        ref={shutter}
        className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-center bg-black"
        style={{ height: `calc(${SHUTTER}px + env(safe-area-inset-bottom))`, paddingBottom: "env(safe-area-inset-bottom)", transform: `translateY(${lift * 100}%)`, opacity: 1 - lift, pointerEvents: lift > 0.5 ? "none" : "auto", transition: offset !== null ? "none" : "transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease" }}
      >
        {!native && <button type="button" onClick={() => picker.current?.click()} className="absolute left-4 flex items-center gap-1 text-xs text-white/80"><ImagePlus className="size-4" /> Choose</button>}
        <button type="button" onClick={snap} aria-label="Take a photo" className="flex size-[4.5rem] items-center justify-center rounded-full border-4 border-white"><span className="size-14 rounded-full bg-white" /></button>
      </div>
      <input ref={picker} type="file" accept="image/*,video/*" className="hidden" aria-label="Choose a picture" onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) look(file);
      }} />
      {picked.length > 0 && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-shade-900 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setPicked([])} aria-label="Clear selection" className="flex size-9 items-center justify-center rounded-full hover:bg-white/10"><X className="size-5" /></button>
          <span className="flex-1 text-sm">{picked.length} selected</span>
          <button type="button" onClick={() => void sendPicked()} aria-label={`Send ${picked.length} pictures`} className="flex h-12 items-center gap-2 rounded-full bg-brand-500 px-5 text-sm font-semibold text-shade-950"><Check className="size-5" /> Send {picked.length}</button>
        </div>
      )}
      {busy && <div className="absolute inset-0 z-[35] flex items-center justify-center bg-black/40"><Loader2 className="size-7 animate-spin" /></div>}
    </div>
  );
}
