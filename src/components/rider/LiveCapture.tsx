"use client";

// A camera that only takes a live picture: no gallery, no file picker, so a saved photo cannot stand in for a person.
// The face scan asks for a movement and counts down before it takes the picture.
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, ScanFace, X } from "lucide-react";
import type { PhotoKind } from "@/lib/rider";

const SIDE = 1280;
const MAX_CHARS = 690_000;

export function LiveCapture({ mode, instruction, onDone, onClose }: { mode: PhotoKind; instruction: string; onDone: (image: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const face = mode.startsWith("face");

  useEffect(() => {
    let active = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("This phone cannot open the camera here.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: face ? "user" : "environment" }, audio: false })
      .then((next) => {
        if (!active) return next.getTracks().forEach((track) => track.stop());
        stream.current = next;
        if (video.current) {
          video.current.srcObject = next;
          void video.current.play().catch(() => undefined);
        }
        setReady(true);
      })
      .catch(() => active && setError("Allow the camera to continue."));
    return () => {
      active = false;
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [face]);

  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      snap();
      return;
    }
    const timer = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  function snap() {
    const element = video.current;
    if (!element || !element.videoWidth) {
      setCount(null);
      return;
    }
    const scale = Math.min(1, SIDE / Math.max(element.videoWidth, element.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(element.videoWidth * scale);
    canvas.height = Math.round(element.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(element, 0, 0, canvas.width, canvas.height);
    // Smaller until it fits what the server takes.
    let quality = 0.85;
    let image = canvas.toDataURL("image/jpeg", quality);
    while (image.length > MAX_CHARS && quality > 0.4) {
      quality -= 0.1;
      image = canvas.toDataURL("image/jpeg", quality);
    }
    onDone(image);
  }

  const Icon = face ? ScanFace : Camera;
  return (
    <div role="dialog" aria-label="Camera" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="relative min-h-0 flex-1">
        <video ref={video} autoPlay playsInline muted className={`size-full bg-black object-cover ${face ? "-scale-x-100" : ""}`} />
        <button type="button" onClick={onClose} aria-label="Close camera" className="absolute top-3 left-3 flex size-10 items-center justify-center rounded-full bg-black/50"><X className="size-5" /></button>
        {face && <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 h-[55%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-dashed border-white/70" />}
        {count !== null && count > 0 && <span className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white/90 drop-shadow">{count}</span>}
        {error && <p role="alert" className="absolute inset-x-6 top-1/3 text-center text-sm text-white/90">{error}</p>}
      </div>
      <div className="flex flex-col items-center gap-3 bg-black px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="text-center text-sm text-white/80">{count !== null && face ? instruction : instruction}</p>
        <button type="button" disabled={!ready || count !== null} onClick={() => (face ? setCount(3) : snap())} className="flex h-12 items-center gap-2 rounded-full bg-brand-500 px-7 text-sm font-semibold text-shade-950 disabled:opacity-50">
          {count !== null ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-5" />}
          {face ? "Start the scan" : "Take photo"}
        </button>
      </div>
    </div>
  );
}
