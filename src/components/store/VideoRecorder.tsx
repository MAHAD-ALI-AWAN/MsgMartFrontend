"use client";

// Records a parcel video inside the app, with MsgMart's mark and a one-time code drawn over every picture.
// Nothing can be picked from the gallery: a video comes only from this camera, so it carries the mark.
import { useEffect, useRef, useState } from "react";
import { Camera, Circle, Loader2, RotateCcw, Square, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Sent whole to the server, which takes up to 60 MB: three minutes at this rate stays well under it. */
const MAX_SECONDS = 180;
const BITS_PER_SECOND = 1_500_000;

const TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
const pickType = () => (typeof MediaRecorder === "undefined" ? "" : (TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? ""));

/** MsgMart's mark: a rounded badge and the name, plus the code and time, drawn over one picture. */
function stamp(context: CanvasRenderingContext2D, width: number, height: number, tag: string, who: string) {
  const unit = Math.max(12, Math.round(width / 40));
  // A faint repeating mark all over the picture, so cropping a corner cannot remove it.
  context.save();
  context.globalAlpha = 0.13;
  context.fillStyle = "#ffffff";
  context.font = `bold ${unit * 1.6}px sans-serif`;
  context.rotate(-0.4);
  for (let y = -height; y < height * 1.5; y += unit * 6) for (let x = -width; x < width * 1.5; x += unit * 12) context.fillText("MsgMart", x + ((y / (unit * 6)) % 2) * unit * 6, y);
  context.restore();
  // The badge, top left.
  context.save();
  const pad = unit * 0.6;
  context.fillStyle = "rgba(0,0,0,0.55)";
  context.beginPath();
  context.roundRect(pad, pad, unit * 9.2, unit * 2.6, unit * 0.7);
  context.fill();
  const gradient = context.createLinearGradient(pad, pad, pad + unit * 2, pad + unit * 2);
  gradient.addColorStop(0, "#7c5cff");
  gradient.addColorStop(1, "#c04bff");
  context.fillStyle = gradient;
  context.beginPath();
  context.roundRect(pad * 1.5, pad * 1.5, unit * 1.9, unit * 1.9, unit * 0.5);
  context.fill();
  context.fillStyle = "#fff";
  context.font = `bold ${unit * 1.35}px sans-serif`;
  context.textBaseline = "middle";
  context.fillText("M", pad * 1.5 + unit * 0.4, pad * 1.5 + unit * 1);
  context.font = `bold ${unit * 1.2}px sans-serif`;
  context.fillText("MsgMart", pad * 1.5 + unit * 2.3, pad * 1.5 + unit * 0.65);
  context.font = `${unit * 0.72}px sans-serif`;
  context.fillStyle = "#ffd36b";
  context.fillText(who, pad * 1.5 + unit * 2.3, pad * 1.5 + unit * 1.55);
  context.restore();
  // The code and the time, along the bottom.
  context.save();
  context.fillStyle = "rgba(0,0,0,0.6)";
  context.fillRect(0, height - unit * 3, width, unit * 3);
  context.fillStyle = "#ffffff";
  context.textBaseline = "middle";
  context.font = `bold ${unit * 1.5}px monospace`;
  context.fillText(tag, pad, height - unit * 1.5);
  context.font = `${unit * 0.9}px sans-serif`;
  context.textAlign = "right";
  context.fillText(new Date().toLocaleString(), width - pad, height - unit * 1.5);
  context.restore();
}

type Phase = "idle" | "starting" | "recording" | "review" | "uploading";

export function VideoRecorder({ label, who, hint, getTag, upload, onClose }: {
  /** The button's words. */
  label: string;
  /** Who is recording, drawn under the name: "Parcel opening" or "Packing". */
  who: string;
  hint?: string;
  /** Asks the server for the one-time code, before filming starts. */
  getTag: () => Promise<string>;
  /** Sends the finished recording with its code. */
  upload: (video: Blob, type: string, tag: string, onProgress: (sent: number, total: number) => void) => Promise<void>;
  /** Called after the upload worked. */
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [tag, setTag] = useState("");
  const [preview, setPreview] = useState("");
  const [progress, setProgress] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const source = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const frame = useRef(0);
  const clock = useRef(0);
  const result = useRef<{ blob: Blob; type: string } | null>(null);

  function release() {
    cancelAnimationFrame(frame.current);
    window.clearInterval(clock.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }
  useEffect(() => release, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function close() {
    if (recorder.current?.state === "recording") recorder.current.onstop = null;
    release();
    setOpen(false);
    setPhase("idle");
    setPreview("");
    setError("");
    setSeconds(0);
  }

  async function start() {
    setError("");
    setPhase("starting");
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("This phone cannot record video in the app.");
      // The code first: it is drawn into every picture.
      const code = await getTag();
      setTag(code);
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
      stream.current = media;
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = media;
      await video.play();
      source.current = video;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const surface = canvas.current!;
      surface.width = width;
      surface.height = height;
      const context = surface.getContext("2d")!;
      const draw = () => {
        context.drawImage(video, 0, 0, width, height);
        stamp(context, width, height, code, who);
        frame.current = requestAnimationFrame(draw);
      };
      draw();
      const mix = new MediaStream([...surface.captureStream(24).getVideoTracks(), ...media.getAudioTracks()]);
      const type = pickType();
      const made = new MediaRecorder(mix, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: BITS_PER_SECOND });
      chunks.current = [];
      made.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      made.onstop = () => {
        const base = (made.mimeType || type || "video/webm").split(";")[0];
        result.current = { blob: new Blob(chunks.current, { type: base }), type: base };
        release();
        setPreview(URL.createObjectURL(result.current.blob));
        setPhase("review");
      };
      recorder.current = made;
      made.start(1000);
      setSeconds(0);
      clock.current = window.setInterval(() => {
        setSeconds((value) => {
          if (value + 1 >= MAX_SECONDS && made.state === "recording") made.stop();
          return value + 1;
        });
      }, 1000);
      setPhase("recording");
    } catch (problem) {
      release();
      setPhase("idle");
      setError(problem instanceof DOMException && problem.name === "NotAllowedError" ? "Camera or microphone is off for MsgMart. Allow them in the phone's settings." : problem instanceof Error ? problem.message : "Recording could not start.");
    }
  }

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function send() {
    if (!result.current) return;
    setPhase("uploading");
    setError("");
    try {
      await upload(result.current.blob, result.current.type, tag, (sent, total) => setProgress(total ? Math.min(100, Math.round((sent / total) * 100)) : 0));
      close();
      onClose?.();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The video could not be uploaded.");
      setPhase("review");
    }
  }

  if (!open) {
    return (
      <div className="space-y-1">
        <Button type="button" variant="outline" onClick={() => setOpen(true)} className="h-9 w-full rounded-full border-brand-500/50 text-xs text-brand-200">
          <Camera className="mr-1.5 size-3.5" /> {label}
        </Button>
        {hint && <p className="text-center text-[10px] text-shade-500">{hint}</p>}
      </div>
    );
  }

  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[70] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-semibold">{who}</p>
        <button type="button" aria-label="Close" onClick={close} disabled={phase === "uploading"} className="rounded-full p-1.5 hover:bg-white/10"><X className="size-5" /></button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <canvas ref={canvas} className={phase === "recording" || phase === "starting" ? "max-h-full max-w-full" : "hidden"} />
        {preview && phase !== "recording" && <video src={preview} controls playsInline className="max-h-full max-w-full" />}
        {phase === "idle" && (
          <div className="space-y-3 px-6 text-center">
            <p className="text-lg font-bold">Record with the MsgMart camera</p>
            <p className="text-sm text-shade-300">The MsgMart mark and a one-time code are put on every picture, so the video can be checked as genuine. A video from the gallery is not accepted.</p>
            {hint && <p className="text-xs text-shade-400">{hint}</p>}
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <Button type="button" onClick={() => void start()} className="h-12 rounded-full bg-rose-600 px-8 text-white hover:bg-rose-500"><Circle className="mr-2 size-4 fill-current" /> Start recording</Button>
          </div>
        )}
        {phase === "starting" && <Loader2 className="absolute size-8 animate-spin" />}
      </div>
      <div className="space-y-2 px-4 py-4">
        {error && phase !== "idle" && <p role="alert" className="text-center text-sm text-rose-300">{error}</p>}
        {phase === "recording" && (
          <div className="flex items-center justify-center gap-4">
            <span className="flex items-center gap-1.5 text-sm"><span className="size-2.5 animate-pulse rounded-full bg-rose-500" /> {time} / {Math.floor(MAX_SECONDS / 60)}:00</span>
            <Button type="button" onClick={stop} className="h-12 rounded-full bg-white px-8 text-black hover:bg-shade-200"><Square className="mr-2 size-4 fill-current" /> Stop</Button>
          </div>
        )}
        {phase === "review" && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => { setPreview(""); setPhase("idle"); }} className="h-11 flex-1 rounded-full border-shade-600 bg-transparent text-white"><RotateCcw className="mr-1.5 size-4" /> Record again</Button>
            <Button type="button" onClick={() => void send()} className="h-11 flex-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-500"><Upload className="mr-1.5 size-4" /> Use this video</Button>
          </div>
        )}
        {phase === "uploading" && (
          <div className="space-y-1" role="status" aria-live="polite">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${progress}%` }} /></div>
            <p className="text-center text-xs text-shade-300">Uploading… {progress}%. Please keep the app open.</p>
          </div>
        )}
        {phase === "recording" && <p className="text-center text-[11px] text-shade-400">Code on the video: <b className="font-mono text-white">{tag}</b></p>}
      </div>
    </div>
  );
}
