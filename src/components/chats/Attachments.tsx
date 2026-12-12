"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Mic, Pause, Paperclip, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CameraSheet } from "./CameraSheet";

const plain = "size-9 shrink-0 rounded-full text-shade-400 hover:bg-shade-800 hover:text-brand-300";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Attach a file or record a voice note, with a recording bar like a messenger's. */
export function Attachments({ onFile }: { onFile: (file: File) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const send = useRef(true);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const analyser = useRef<AnalyserNode | null>(null);
  const context = useRef<AudioContext | null>(null);
  const [levels, setLevels] = useState<number[]>([]);

  // Counts only while it is really recording.
  useEffect(() => {
    if (!recording || paused) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording, paused]);

  // The loudness of the voice, many times a second, drawn as bars.
  useEffect(() => {
    if (!recording || paused) return;
    const samples = new Uint8Array(512);
    const timer = setInterval(() => {
      const node = analyser.current;
      if (!node) return;
      node.getByteTimeDomainData(samples);
      let peak = 0;
      for (const value of samples) peak = Math.max(peak, Math.abs(value - 128));
      setLevels((prev) => [...prev.slice(-59), Math.min(1, peak / 80)]);
    }, 80);
    return () => clearInterval(timer);
  }, [recording, paused]);

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const next = new MediaRecorder(stream);
      const audio = new AudioContext();
      const source = audio.createMediaStreamSource(stream);
      const node = audio.createAnalyser();
      node.fftSize = 1024;
      source.connect(node);
      analyser.current = node;
      context.current = audio;
      const parts: Blob[] = [];
      send.current = true;
      next.ondataavailable = (event) => parts.push(event.data);
      next.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        void context.current?.close().catch(() => undefined);
        context.current = null;
        analyser.current = null;
        recorder.current = null;
        setRecording(false);
        setPaused(false);
        const type = (next.mimeType || "audio/webm").split(";")[0];
        if (send.current && parts.length) onFile(new File(parts, `Voice note.${type.split("/")[1]}`, { type }));
      };
      recorder.current = next;
      next.start();
      setSeconds(0);
      setLevels([]);
      setPaused(false);
      setRecording(true);
    } catch {
      setError("Allow the microphone to record.");
    }
  }

  function finish(keep: boolean) {
    send.current = keep;
    recorder.current?.stop();
  }

  function togglePause() {
    const current = recorder.current;
    if (!current) return;
    if (current.state === "recording") current.pause();
    else current.resume();
    setPaused(current.state === "paused");
  }

  return (
    <>
      <input
        ref={picker}
        type="file"
        className="hidden"
        aria-label="Choose a file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <Button type="button" variant="ghost" size="icon" onClick={() => picker.current?.click()} aria-label="Attach a file" className={plain}>
        <Paperclip className="size-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={() => setCameraOpen(true)} aria-label="Take a photo" className={plain}>
        <Camera className="size-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={start} aria-label="Record a voice note" title={error || undefined} className={plain}>
        <Mic className="size-4" />
      </Button>

      {cameraOpen && <CameraSheet onFile={onFile} onClose={() => setCameraOpen(false)} />}

      {recording && (
        <div role="group" aria-label="Recording a voice note" className="absolute inset-0 z-20 flex items-center gap-3 bg-shade-900 px-3">
          <Button type="button" variant="ghost" size="icon" onClick={() => finish(false)} aria-label="Delete recording" className="size-10 shrink-0 rounded-full text-rose-400 hover:bg-shade-800">
            <Trash2 className="size-5" />
          </Button>
          <span className={paused ? "size-2.5 rounded-full bg-shade-500" : "size-2.5 animate-pulse rounded-full bg-rose-500"} />
          <span className="min-w-12 text-sm tabular-nums text-white" role="timer">
            {clock(seconds)}
          </span>
          <div className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden="true">
            {levels.map((level, index) => (
              <span
                key={index}
                className={paused ? "w-[3px] shrink-0 rounded-full bg-shade-600" : "w-[3px] shrink-0 rounded-full bg-brand-400"}
                style={{ height: `${Math.max(12, Math.round(level * 100))}%` }}
              />
            ))}
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={togglePause} aria-label={paused ? "Resume recording" : "Pause recording"} className="size-10 shrink-0 rounded-full text-shade-300 hover:bg-shade-800">
            {paused ? <Mic className="size-5" /> : <Pause className="size-5" />}
          </Button>
          <Button type="button" size="icon" onClick={() => finish(true)} aria-label="Send voice note" className="size-10 shrink-0 rounded-full bg-brand-500 text-shade-950 hover:bg-brand-400">
            <Send className="size-4" />
          </Button>
        </div>
      )}
    </>
  );
}
