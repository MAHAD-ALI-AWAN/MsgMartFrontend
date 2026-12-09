"use client";

// Reads a QR code from the camera, or from a photo when the camera cannot be used
// (browsers allow the camera only on https or localhost).
import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";

type Detector = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>> };
type DetectorClass = new (options: { formats: string[] }) => Detector;

/** The browser's own reader when it has one, otherwise jsQR. */
async function makeReader(): Promise<(canvas: HTMLCanvasElement) => Promise<string | null>> {
  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Native) {
    try {
      const detector = new Native({ formats: ["qr_code"] });
      return async (canvas) => (await detector.detect(canvas))[0]?.rawValue ?? null;
    } catch {
      // Falls through to jsQR.
    }
  }
  const { default: jsQR } = await import("jsqr");
  return async (canvas) => {
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, width, height)?.data ?? null;
  };
}

export function QrScanner({ onResult }: {
  /** Called once per code read; scanning pauses until it settles. */
  onResult: (text: string) => Promise<void>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [cameraNote, setCameraNote] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const handle = useRef(onResult);
  useEffect(() => {
    handle.current = onResult;
  });

  const settle = async (text: string) => {
    busyRef.current = true;
    setBusy(true);
    try {
      await handle.current(text);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const canvas = document.createElement("canvas");

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraNote("This browser does not allow the camera here. Take a photo of the code instead.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch {
        setCameraNote("The camera could not be opened. Allow it, or take a photo of the code instead.");
        return;
      }
      if (stopped) return stream.getTracks().forEach((track) => track.stop());
      const element = video.current!;
      element.srcObject = stream;
      await element.play().catch(() => undefined);
      const read = await makeReader();
      const tick = async () => {
        if (stopped) return;
        if (!busyRef.current && element.videoWidth) {
          canvas.width = element.videoWidth;
          canvas.height = element.videoHeight;
          canvas.getContext("2d", { willReadFrequently: true })!.drawImage(element, 0, 0);
          const text = await read(canvas).catch(() => null);
          if (text && !stopped) await settle(text);
        }
        timer = setTimeout(tick, 250);
      };
      void tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    // Started once; `settle` reads the latest handler through a ref.
  }, []);

  async function fromPhoto(file: File) {
    setCameraNote("");
    const image = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    // Large photos are scaled down; QR codes stay readable.
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d", { willReadFrequently: true })!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const text = await (await makeReader())(canvas);
    if (!text) return setCameraNote("No QR code was found in that photo. Try again, closer and straight on.");
    await settle(text);
  }

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-2xl bg-black">
        <video ref={video} muted playsInline className="size-full object-cover" />
        {/* The frame to aim at. */}
        <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-brand-400/80 shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" />
        {(cameraNote || busy) && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-shade-300">
            {busy ? "Linking..." : <span className="flex flex-col items-center gap-2"><Camera className="size-6 text-shade-500" />{cameraNote}</span>}
          </div>
        )}
      </div>
      <label className="mx-auto flex w-fit">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          aria-label="Take or choose a photo of the code"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void fromPhoto(file).catch(() => setCameraNote("That photo could not be read."));
          }}
        />
        <Button type="button" variant="ghost" size="sm" className="pointer-events-none text-brand-300" tabIndex={-1}>
          <ImageUp className="size-4" />
          Use a photo instead
        </Button>
      </label>
    </div>
  );
}
