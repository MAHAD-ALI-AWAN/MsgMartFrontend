"use client";

// Pictures sent together are one bubble with a grid of up to four, and "+N" on the last when there are more: like WhatsApp.
import { useEffect, useState } from "react";
import { Check, CheckCheck, ChevronLeft, ChevronRight, Download, Loader2, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatMessageItem } from "@/data/chats";
import type { MediaInfo } from "@/lib/e2ee/engine";
import { cleanName } from "@/lib/album";
import { loadMedia } from "@/lib/e2ee/media";
import { useSession, userKeyOf } from "@/lib/session";
import { cn } from "@/lib/utils";

/** One picture, decrypted on this device. */
function usePicture(media: MediaInfo) {
  const userKey = userKeyOf(useSession());
  const [result, setResult] = useState<{ id: string; url?: string } | null>(null);
  useEffect(() => {
    let url: string | undefined;
    let active = true;
    loadMedia(userKey, media)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setResult({ id: media.mediaId, url });
      })
      .catch(() => active && setResult({ id: media.mediaId }));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The file never changes once sent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.mediaId, userKey]);
  return result?.id === media.mediaId ? { ready: true as const, url: result.url } : { ready: false as const, url: undefined };
}

function Tile({ media, more, onOpen }: { media: MediaInfo; more: number; onOpen: () => void }) {
  const { ready, url } = usePicture(media);
  return (
    <button type="button" onClick={onOpen} aria-label={more ? `Open ${more} more pictures` : `Open ${cleanName(media.name)}`} className="relative aspect-square overflow-hidden bg-black/25">
      {!ready ? (
        <span className="flex size-full items-center justify-center"><Loader2 className="size-5 animate-spin opacity-70" /></span>
      ) : url ? (
        // A local blob, which the Next image optimiser cannot read.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={cleanName(media.name)} className="size-full animate-in object-cover duration-200 fade-in" />
      ) : (
        <span className="flex size-full items-center justify-center text-[10px] opacity-70">Unavailable</span>
      )}
      {more > 0 && <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-2xl font-semibold text-white">+{more}</span>}
    </button>
  );
}

/** Looks at the pictures one by one, with arrows and a count. */
function Gallery({ list, start, onClose }: { list: MediaInfo[]; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const media = list[index];
  const { ready, url } = usePicture(media);
  const go = (step: number) => setIndex((value) => Math.min(list.length - 1, Math.max(0, value + step)));
  return (
    <div role="dialog" aria-label="Pictures" className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="flex h-14 items-center justify-between px-2">
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="size-9 text-white hover:bg-white/10"><X className="size-5" /></Button>
        <span className="text-sm tabular-nums">{index + 1} / {list.length}</span>
        {url ? <a href={url} download={cleanName(media.name)} aria-label={`Save ${cleanName(media.name)}`} className="flex size-9 items-center justify-center rounded-md hover:bg-white/10"><Download className="size-5" /></a> : <span className="size-9" />}
      </div>
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center p-2"
        onTouchStart={(event) => {
          (event.currentTarget as HTMLElement).dataset.x = String(event.touches[0].clientX);
        }}
        onTouchEnd={(event) => {
          const from = Number((event.currentTarget as HTMLElement).dataset.x);
          const dx = event.changedTouches[0].clientX - from;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        {!ready ? <Loader2 className="size-7 animate-spin" /> : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={cleanName(media.name)} className="max-h-full max-w-full object-contain" />
        ) : <p className="text-sm opacity-70">This picture is not available.</p>}
        {index > 0 && <button type="button" onClick={() => go(-1)} aria-label="Previous picture" className="absolute left-1 flex size-10 items-center justify-center rounded-full bg-black/50"><ChevronLeft className="size-6" /></button>}
        {index < list.length - 1 && <button type="button" onClick={() => go(1)} aria-label="Next picture" className="absolute right-1 flex size-10 items-center justify-center rounded-full bg-black/50"><ChevronRight className="size-6" /></button>}
      </div>
    </div>
  );
}

export function AlbumBubble({ messages, senderName }: { messages: ChatMessageItem[]; senderName?: string }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const mine = messages[0].sender === "buyer";
  const list = messages.flatMap((message) => (message.media ? [message.media] : []));
  const shown = list.slice(0, 4);
  // The last visible tile hides itself under "+N", so N counts it too.
  const more = list.length > 4 ? list.length - 3 : 0;
  const last = messages[messages.length - 1];
  // The ticks show the least that has happened to any of them: read only once every picture is read.
  const rank = { sent: 0, delivered: 1, read: 2 } as const;
  const status = messages.reduce<"sent" | "delivered" | "read">((low, message) => (rank[message.status ?? "sent"] < rank[low] ? (message.status ?? "sent") : low), "read");
  const failed = messages.some((message) => message.error);
  return (
    <div className={cn("flex min-w-0", mine ? "justify-end" : "justify-start")}>
      <div className={cn("w-64 max-w-[86%] rounded-2xl p-1 shadow-sm", mine ? "rounded-br-md bg-gradient-to-br from-brand-600 to-brand-700 text-white" : "rounded-bl-md border border-shade-800 bg-shade-900 text-shade-100")}>
        {senderName && <p className="px-2 pt-0.5 pb-1 text-xs font-semibold text-brand-300">{senderName}</p>}
        <div className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-xl">
          {shown.map((media, index) => <Tile key={media.mediaId} media={media} more={index === 3 ? more : 0} onOpen={() => setViewing(index)} />)}
        </div>
        <p className={cn("flex items-center justify-end gap-1 px-2 pt-0.5 text-[10px]", mine ? "text-brand-100/80" : "text-shade-500")}>
          {last.expiresAt && <Timer className="size-3" aria-label="Disappearing" />}
          <span>{last.timestamp}</span>
          {mine && !failed && messages.some((message) => message.status) &&
            // One tick: sent. Two: delivered. Two blue: read.
            (status === "read" ? (
              <CheckCheck className="size-3.5 text-sky-300" aria-label="Read" />
            ) : status === "delivered" ? (
              <CheckCheck className="size-3.5 text-brand-100/70" aria-label="Delivered" />
            ) : (
              <Check className="size-3.5 text-brand-100/70" aria-label="Sent" />
            ))}
        </p>
      </div>
      {viewing !== null && <Gallery list={list} start={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
