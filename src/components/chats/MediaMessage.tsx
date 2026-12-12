"use client";

import { dataUrlOf, isStickerName, keepSticker } from "@/lib/stickers";
import { useEffect, useRef, useState } from "react";
import { Download, FileText, Loader2, Pause, Play } from "lucide-react";
import { mediaKind } from "@/lib/e2ee/crypto-files";
import type { MediaInfo } from "@/lib/e2ee/engine";
import { loadMedia } from "@/lib/e2ee/media";
import { useSession, userKeyOf } from "@/lib/session";

const size = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const SPEEDS = [1, 1.5, 2];
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** A voice note: play or pause, a bar to drag, the time, and 1x / 1.5x / 2x. */
function VoiceNote({ url }: { url: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);
  const [speed, setSpeed] = useState(1);

  // A recording made in the browser often reports no length until it has played once.
  const known = Number.isFinite(length) && length > 0;
  return (
    <div className="mb-1 flex w-64 max-w-full items-center gap-2">
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(event) => setLength(event.currentTarget.duration)}
        onDurationChange={(event) => setLength(event.currentTarget.duration)}
        onTimeUpdate={(event) => {
          setAt(event.currentTarget.currentTime);
          if (!Number.isFinite(event.currentTarget.duration)) return;
          setLength(event.currentTarget.duration);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setAt(0);
        }}
      />
      <button
        type="button"
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        onClick={() => {
          const element = audio.current;
          if (!element) return;
          if (element.paused) void element.play();
          else element.pause();
        }}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-black/25"
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <div className="min-w-0 flex-1">
        <input
          type="range"
          min={0}
          max={known ? length : 1}
          step="any"
          value={known ? Math.min(at, length) : 0}
          disabled={!known}
          aria-label="Position in the voice note"
          onChange={(event) => {
            if (audio.current) audio.current.currentTime = Number(event.target.value);
            setAt(Number(event.target.value));
          }}
          className="h-1 w-full accent-current"
        />
        <span className="mt-0.5 block text-[10px] tabular-nums opacity-70">{known ? `${time(at)} / ${time(length)}` : time(at)}</span>
      </div>
      <button
        type="button"
        aria-label={`Speed ${speed}x. Tap to change`}
        onClick={() => {
          const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
          setSpeed(next);
          if (audio.current) audio.current.playbackRate = next;
        }}
        className="shrink-0 rounded-full bg-black/25 px-2 py-1 text-[10px] font-semibold"
      >
        {speed}x
      </button>
    </div>
  );
}

/** A sticker: large, no frame, and a button to keep it with the person's own. */
function Sticker({ url, gif }: { url: string; gif: boolean }) {
  const [kept, setKept] = useState(false);
  async function keep() {
    setKept(keepSticker(await dataUrlOf(await (await fetch(url)).blob())));
  }
  return (
    <div className={gif ? "relative w-48 max-w-full" : "relative size-36"}>
      {/* A local blob, which the Next image optimiser cannot read. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={gif ? "GIF" : "Sticker"} className={gif ? "max-h-56 w-full rounded-xl object-contain" : "size-full object-contain"} />
      {!gif && <button type="button" onClick={() => void keep()} aria-label="Keep this sticker" className="absolute right-0 bottom-0 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white">
        {kept ? "Kept" : "+ Keep"}
      </button>}
    </div>
  );
}

/** A received or sent file, decrypted on this device. */
export function MediaMessage({ media }: { media: MediaInfo }) {
  const userKey = userKeyOf(useSession());
  const [result, setResult] = useState<{ id: string; url?: string; error?: string } | null>(null);
  const current = result?.id === media.mediaId ? result : null;

  useEffect(() => {
    let url: string | undefined;
    let active = true;
    loadMedia(userKey, media)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setResult({ id: media.mediaId, url });
      })
      .catch((error: Error) => active && setResult({ id: media.mediaId, error: error.message }));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The file never changes once sent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.mediaId, userKey]);

  if (current?.error) return <p className="mb-1 text-xs opacity-70">{current.error}</p>;
  const url = current?.url;
  const kind = mediaKind(media.mime);
  if (!url) {
    // A picture or video holds its place at once, so the chat does not jump when it arrives.
    if ((kind === "image" || kind === "video") && !isStickerName(media.name)) {
      return (
        <div role="status" aria-label={`Loading ${media.name}`} className="mb-1 flex h-52 w-60 max-w-full items-center justify-center rounded-lg bg-black/25">
          <Loader2 className="size-6 animate-spin opacity-70" />
        </div>
      );
    }
    return (
      <p className="mb-1 flex items-center gap-2 text-xs opacity-70">
        <Loader2 className="size-3.5 animate-spin" />
        {media.name}
      </p>
    );
  }

  if (kind === "image" && isStickerName(media.name)) return <Sticker url={url} gif={media.mime === "image/gif"} />;
  if (kind === "image") {
    return (
      <a href={url} download={media.name} className="mb-1 block" aria-label={`Save ${media.name}`}>
        {/* A local blob, which the Next image optimiser cannot read. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={media.name} className="max-h-72 w-full animate-in rounded-lg object-contain duration-200 fade-in" />
      </a>
    );
  }
  if (kind === "video") return <video src={url} controls playsInline className="mb-1 max-h-72 w-full rounded-lg" />;
  if (kind === "audio") return <VoiceNote url={url} />;
  return (
    <a href={url} download={media.name} className="mb-1 flex items-center gap-2 rounded-lg bg-black/20 p-2">
      <FileText className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">{media.name}</span>
        <span className="block text-[10px] opacity-70">{size(media.size)}</span>
      </span>
      <Download className="size-4 shrink-0" />
    </a>
  );
}
