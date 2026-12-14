"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Attachments } from "./Attachments";
import { EmojiPicker } from "./EmojiPicker";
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
  const boxRef = useRef<HTMLTextAreaElement>(null);

  // The box grows with what is typed, up to about five lines, then scrolls: like WhatsApp.
  const fit = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    // Empty: back to one line. A height measured while the box was still being laid out (or squeezed
    // narrow) must never be left behind, or the bar stays three lines tall with nothing typed.
    box.style.height = "";
    if (box.value) box.style.height = `${Math.min(box.scrollHeight, 128)}px`;
  }, []);
  useEffect(fit, [value, fit]);
  // The width changes after the first paint (the chat opening, the keyboard, turning the phone): measure again.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    let width = box.clientWidth;
    const watch = new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      fit();
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, [fit]);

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
      <div className="relative flex items-end gap-2">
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
        <div className="flex min-w-0 flex-1 items-end rounded-3xl border border-shade-800 bg-shade-950 focus-within:border-brand-500/50">
          {onFile && <EmojiPicker onPick={(emoji) => onChange(value + emoji)} onSticker={onFile} />}
          <textarea
            ref={boxRef}
            rows={1}
            value={value}
            maxLength={onFile ? 2000 : 500}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(event) => {
              // On a computer Enter sends and Shift+Enter starts a new line; on a phone Enter starts a new line and the arrow sends.
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              if (window.matchMedia("(pointer: coarse)").matches) return;
              event.preventDefault();
              if (hasText) event.currentTarget.form?.requestSubmit();
            }}
            placeholder={listening ? "Listening..." : placeholder}
            enterKeyHint="enter"
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base leading-5 text-white outline-none placeholder:text-shade-500 sm:text-sm"
          />
          {onFile && <Attachments onFile={onFile} />}
        </div>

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
