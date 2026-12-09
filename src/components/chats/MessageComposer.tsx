"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Attachments } from "./Attachments";
import { EmojiPicker } from "./EmojiPicker";
import { Input } from "@/components/ui/input";
import { useIsClient } from "@/lib/local-store";
import { getRecognitionCtor, transcriptOf, VOICE_LANGS, type SpeechRecognitionLike } from "@/lib/speech";
import { cn } from "@/lib/utils";

interface MessageComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  placeholder: string;
  /** Show the voice-input controls (AI thread only). */
  voice?: boolean;
  /** Set for chats with people, which can carry files. */
  onFile?: (file: File) => void;
  /** Set in the AI thread: find the product in a photo. */
  onPhoto?: (file: File) => void;
}

export function MessageComposer({
  value,
  onChange,
  onSubmit,
  placeholder,
  voice = false,
  onFile,
  onPhoto,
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
      const text = transcriptOf(event);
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
      className="shrink-0 border-t border-shade-800/90 bg-shade-900/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:py-2.5"
    >
      {voiceError && (
        <p role="alert" className="pb-1.5 text-[11px] text-rose-400">
          {voiceError}
        </p>
      )}
      <div className="relative flex items-center gap-2">
        {onFile && <EmojiPicker onPick={(emoji) => onChange(value + emoji)} />}
        {onFile && <Attachments onFile={onFile} />}
        {onPhoto && (
          <label title="Search by photo" className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-shade-400 focus-within:ring-1 focus-within:ring-brand-500 hover:bg-shade-800 hover:text-white">
            <ImagePlus className="size-5" />
            <input
              type="file"
              accept="image/*"
              aria-label="Search by photo"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onPhoto(file);
              }}
            />
          </label>
        )}
        <Input
          type="text"
          value={value}
          maxLength={onFile ? 2000 : 500}
          onChange={(e) => onChange(e.target.value)}
          placeholder={listening ? "Listening..." : placeholder}
          className="h-10 min-w-0 flex-1 rounded-full border-shade-800 bg-shade-950 px-4 text-base text-white placeholder:text-shade-500 focus-visible:border-brand-500/50 focus-visible:ring-0 sm:text-sm"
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
              className="h-8 shrink-0 rounded-full border border-shade-700 bg-shade-800 px-2 text-[11px] font-semibold text-shade-300 hover:bg-shade-700 disabled:opacity-50"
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
                "size-10 shrink-0 rounded-full border-shade-700 p-0",
                listening
                  ? "animate-pulse border-rose-500/60 bg-rose-500/15 text-rose-300"
                  : "bg-shade-800 text-shade-300 hover:bg-shade-700"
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
          className="size-10 shrink-0 rounded-full bg-brand-500 p-0 text-shade-950 hover:bg-brand-400 disabled:bg-shade-800 disabled:text-shade-500"
        >
          <Send className="size-4" />
        </Button>
      </div>
    </form>
  );
}
