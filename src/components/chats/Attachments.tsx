"use client";

import { useRef, useState } from "react";
import { Mic, Paperclip, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

const plain = "size-9 shrink-0 rounded-full text-shade-400 hover:bg-shade-800 hover:text-brand-300";

/** Attach a file or record a voice note. */
export function Attachments({ onFile }: { onFile: (file: File) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");

  async function record() {
    if (recorder.current) {
      recorder.current.stop();
      return;
    }
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const next = new MediaRecorder(stream);
      const parts: Blob[] = [];
      next.ondataavailable = (event) => parts.push(event.data);
      next.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        recorder.current = null;
        setRecording(false);
        const type = (next.mimeType || "audio/webm").split(";")[0];
        if (parts.length) onFile(new File(parts, `Voice note.${type.split("/")[1]}`, { type }));
      };
      recorder.current = next;
      next.start();
      setRecording(true);
    } catch {
      setError("Allow the microphone to record.");
    }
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
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={record}
        aria-label={recording ? "Stop and send voice note" : "Record a voice note"}
        title={error || undefined}
        className={recording ? "size-9 shrink-0 animate-pulse rounded-full bg-rose-600 text-white" : plain}
      >
        {recording ? <Square className="size-4" /> : <Mic className="size-4" />}
      </Button>
    </>
  );
}
