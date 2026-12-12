"use client";

import { FileText, Play, X } from "lucide-react";
import type { SendingFile } from "@/hooks/use-peer-chat";

const RING = 2 * Math.PI * 18;

/** A file on its way out, like WhatsApp's: the picture at once, with a circle showing how much has gone and a cross to stop. */
export function SendingBubble({ item, onCancel }: { item: SendingFile; onCancel: () => void }) {
  const percent = Math.round(item.progress * 100);
  const video = item.mime.startsWith("video/");
  return (
    <div role="status" aria-label={`Sending ${item.name}, ${percent} percent`} className="w-60 max-w-[80%] rounded-2xl rounded-br-md bg-brand-600/90 p-1 text-white">
      <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl bg-black/30">
        {item.preview && !video && (
          // A local blob, which the Next image optimiser cannot read.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.preview} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        {item.preview && video && <video src={item.preview} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />}
        {!item.preview && (
          <span className="absolute inset-x-3 top-3 flex items-center gap-2 text-xs">
            <FileText className="size-5 shrink-0" />
            <span className="truncate">{item.name}</span>
          </span>
        )}
        {video && <Play className="absolute size-8 fill-white/70 text-white/70" />}
        <button type="button" onClick={onCancel} aria-label={`Stop sending ${item.name}`} className="relative flex size-12 items-center justify-center rounded-full bg-black/55">
          <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="3" />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - Math.max(0.04, item.progress))}
              className="transition-[stroke-dashoffset] duration-200"
            />
          </svg>
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}
