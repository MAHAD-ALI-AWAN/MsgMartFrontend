"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Attachments } from "./Attachments";
import { EmojiPicker } from "./EmojiPicker";
import { Input } from "@/components/ui/input";
import { useIsClient } from "@/lib/local-store";
import { cn } from "@/lib/utils";

// Minimal Web Speech API typings (not part of the default DOM lib).
interface SpeechResultLike {
  0: { transcript: string };
  isFinal: boolean;
}
interface SpeechEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const VOICE_LANGS = [
  { code: "en-US", label: "EN" },
  { code: "ur-PK", label: "UR" },
] as const;

interface MessageComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  placeholder: string;
  /** Show the voice-input controls (AI thread only). */
  voice?: boolean;
  /** Set for chats with people, which can carry files. */
  onFile?: (file: File) => void;
}

export function MessageComposer({
  value,
  onChange,
  onSubmit,
  placeholder,
  voice = false,
  onFile,
}: MessageComposerProps) {
  const hasText = value.trim().length > 0;
  const isClient = useIsClient();
  const voiceSupported = voice && isClient && getRecognitionCtor() !== null;

  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<(typeof VOICE_LANGS)[number]>(
    VOICE_LANGS[0]
  );
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = voiceLang.code;
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      const text = transcript.trim();
      if (text) onChange(value.trim() ? `${value.trim()} ${text}` : text);
    };
    recognition.onerror = () => {
      setVoiceError("Couldn't hear that. Check microphone permission and try again.");
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setVoiceError("");
    setListening(true);
    recognition.start();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="shrink-0 border-t border-zinc-800/90 bg-zinc-900/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:py-2.5"
    >
      {voiceError && (
        <p role="alert" className="pb-1.5 text-[11px] text-rose-400">
          {voiceError}
        </p>
      )}
      <div className="flex items-center gap-2">
        {onFile && <EmojiPicker onPick={(emoji) => onChange(value + emoji)} />}
        {onFile && <Attachments onFile={onFile} />}
        <Input
          type="text"
          value={value}
          maxLength={onFile ? 2000 : 500}
          onChange={(e) => onChange(e.target.value)}
          placeholder={listening ? "Listening..." : placeholder}
          className="h-10 min-w-0 flex-1 rounded-full border-zinc-800 bg-zinc-950 px-4 text-base text-white placeholder:text-zinc-500 focus-visible:border-emerald-500/50 focus-visible:ring-0 sm:text-sm"
        />

        {voiceSupported && (
          <>
            <button
              type="button"
              disabled={listening}
              onClick={() =>
                setVoiceLang((prev) =>
                  prev.code === "en-US" ? VOICE_LANGS[1] : VOICE_LANGS[0]
                )
              }
              aria-label={`Voice language: ${voiceLang.label}. Tap to switch`}
              className="h-8 shrink-0 rounded-full border border-zinc-700 bg-zinc-800 px-2 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-700 disabled:opacity-50"
            >
              {voiceLang.label}
            </button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={toggleListening}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              aria-pressed={listening}
              className={cn(
                "size-10 shrink-0 rounded-full border-zinc-700 p-0",
                listening
                  ? "animate-pulse border-rose-500/60 bg-rose-500/15 text-rose-300"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              )}
            >
              {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </Button>
          </>
        )}

        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          disabled={!hasText}
          className="size-10 shrink-0 rounded-full bg-emerald-500 p-0 text-zinc-950 hover:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          <Send className="size-4" />
        </Button>
      </div>
    </form>
  );
}
