"use client";

import { useEffect, useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { mediaKind } from "@/lib/e2ee/crypto-files";
import type { MediaInfo } from "@/lib/e2ee/engine";
import { loadMedia } from "@/lib/e2ee/media";
import { useSession, userKeyOf } from "@/lib/session";

const size = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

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
  if (!url) {
    return (
      <p className="mb-1 flex items-center gap-2 text-xs opacity-70">
        <Loader2 className="size-3.5 animate-spin" />
        {media.name}
      </p>
    );
  }

  const kind = mediaKind(media.mime);
  if (kind === "image") {
    return (
      <a href={url} download={media.name} className="mb-1 block" aria-label={`Save ${media.name}`}>
        {/* A local blob, which the Next image optimiser cannot read. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={media.name} className="max-h-72 w-full rounded-lg object-contain" />
      </a>
    );
  }
  if (kind === "video") return <video src={url} controls playsInline className="mb-1 max-h-72 w-full rounded-lg" />;
  if (kind === "audio") return <audio src={url} controls className="mb-1 h-10 w-60 max-w-full" />;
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
