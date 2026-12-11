"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, Flag, Send, Trash2, X } from "lucide-react";
import { ReportDialog } from "@/components/ReportDialog";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import { Input } from "@/components/ui/input";
import type { Status } from "@/lib/e2ee/statuses";
import { cn } from "@/lib/utils";
import { MediaMessage } from "./MediaMessage";

const SHOW_MS = 6000;
const TICK_MS = 100;

/** One person's statuses, full screen, one after another. */
export function StatusViewer({ title, items, own, onClose, onReply }: {
  title: string;
  items: Status[];
  own?: boolean;
  onClose: () => void;
  onReply: (status: Status, text: string) => void;
}) {
  const { viewStatus, deleteStatus, contacts } = useMessaging();
  // Start at the first one not seen yet.
  const [index, setIndex] = useState(() => Math.max(0, items.findIndex((item) => !own && !item.seen)));
  const [progress, setProgress] = useState(0);
  const [reply, setReply] = useState("");
  const status = items[Math.min(index, items.length - 1)];
  /** A video stays for its own length, which is known once it has loaded. */
  const [video, setVideo] = useState<{ id: string; ms: number } | null>(null);
  const isVideo = Boolean(status.media?.mime.startsWith("video/"));
  const showMs = !isVideo ? SHOW_MS : video && video.id === String(status.id) ? video.ms : 60_000;

  const go = (next: number) => {
    setProgress(0);
    if (next >= items.length) onClose();
    else setIndex(Math.max(0, next));
  };
  const advance = useRef(go);
  useEffect(() => {
    advance.current = go;
  });

  const see = useRef(viewStatus);
  useEffect(() => {
    see.current = viewStatus;
  });
  useEffect(() => {
    see.current(status);
  }, [status]);

  const [reporting, setReporting] = useState(false);
  // Writing a reply or a report pauses the timer.
  const paused = Boolean(reply) || reporting;
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setProgress((value) => value + TICK_MS / showMs), TICK_MS);
    return () => clearInterval(timer);
  }, [index, paused, showMs]);
  if (progress >= 1) go(index + 1);

  const viewers = (status.viewers ?? []).map((id) => contacts.find((thread) => thread.peerId === id)?.title ?? "Someone");

  return (
    <div role="dialog" aria-label="Status viewer" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex gap-1 p-2">
        {items.map((item, position) => (
          <div key={item.id} className="h-0.5 flex-1 overflow-hidden rounded bg-white/25">
            <div className="h-full bg-white" style={{ width: `${position < index ? 100 : position === index ? Math.min(100, progress * 100) : 0}%` }} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-1">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="text-xs text-white/60">{new Date(status.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
        </div>
        <div className="flex items-center gap-3">
          {own && (
            <button
              type="button"
              aria-label="Delete status"
              onClick={() => {
                deleteStatus(status.id);
                onClose();
              }}
            >
              <Trash2 className="size-5" />
            </button>
          )}
          {!own && (
            <button type="button" aria-label="Report status" onClick={() => setReporting(true)}>
              <Flag className="size-5" />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close status">
            <X className="size-6" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4">
        {/* Tap the left side to go back, the right side to go on. */}
        <button type="button" aria-label="Previous status" className="absolute inset-y-0 left-0 w-1/4" onClick={() => go(index - 1)} />
        <button type="button" aria-label="Next status" className="absolute inset-y-0 right-0 w-1/4" onClick={() => go(index + 1)} />
        {status.media && (
          <div
            className="w-full max-w-md"
            onLoadedMetadata={(event) => {
              const seconds = (event.target as HTMLVideoElement).duration;
              if (Number.isFinite(seconds) && seconds > 0) setVideo({ id: String(status.id), ms: seconds * 1000 });
            }}
          >
            <MediaMessage key={status.media.mediaId} media={status.media} />
          </div>
        )}
        {status.text && <p className={cn("max-w-md text-center whitespace-pre-line", status.media ? "text-base" : "text-2xl")}>{status.text}</p>}
      </div>

      {own ? (
        <p className="flex items-center justify-center gap-2 p-4 text-sm text-white/70">
          <Eye className="size-4" />
          {viewers.length ? `Viewed by ${viewers.join(", ")}` : "No views yet"}
        </p>
      ) : (
        <form
          className="mx-auto flex w-full max-w-md gap-2 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (reply.trim()) onReply(status, reply.trim());
          }}
        >
          <Input value={reply} onChange={(event) => setReply(event.target.value)} maxLength={500} placeholder="Reply" aria-label="Reply to status" className="rounded-full border-white/20 bg-white/10 text-white" />
          <button type="submit" aria-label="Send reply" className="rounded-full bg-brand-600 p-2.5">
            <Send className="size-4" />
          </button>
        </form>
      )}
      {reporting && <ReportDialog kind="user" targetId={status.authorId} onClose={() => setReporting(false)} />}
    </div>
  );
}
