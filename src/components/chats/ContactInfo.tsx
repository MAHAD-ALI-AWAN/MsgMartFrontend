"use client";

// Contact info for a chat with one person, like WhatsApp's: photo, name, number, shared media and settings.
import { useEffect, useState, type ReactNode } from "react";
import { Archive, ArrowLeft, Ban, BellOff, FileText, Flag, Loader2, Lock, Phone, Pin, RotateCcw, Search, ShoppingCart, Timer, Video } from "lucide-react";
import { ReportDialog } from "@/components/ReportDialog";
import { Button } from "@/components/ui/button";
import type { ChatThreadItem } from "@/data/chats";
import { mediaKind } from "@/lib/e2ee/crypto-files";
import type { MediaInfo } from "@/lib/e2ee/engine";
import { TIMER_CHOICES } from "@/lib/e2ee/settings";
import { loadMedia } from "@/lib/e2ee/media";
import { isStickerName } from "@/lib/stickers";
import { useSession, userKeyOf } from "@/lib/session";
import { SecurityCode } from "./SecurityCode";
import { ThreadAvatar } from "./ThreadAvatar";

const row = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-shade-200 hover:bg-shade-900";

/** One picture or video in the grid; opening it saves the decrypted file. */
function Thumb({ media }: { media: MediaInfo }) {
  const userKey = userKeyOf(useSession());
  const [result, setResult] = useState<{ id: string; url?: string } | null>(null);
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
      .catch(() => active && setResult({ id: media.mediaId }));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The file never changes once sent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.mediaId, userKey]);

  const url = current?.url;
  return (
    <div className="aspect-square overflow-hidden rounded-lg bg-shade-900">
      {!current ? (
        <span className="flex size-full items-center justify-center"><Loader2 className="size-4 animate-spin text-shade-500" /></span>
      ) : !url ? (
        <span className="flex size-full items-center justify-center p-1 text-center text-[10px] text-shade-500">Unavailable</span>
      ) : mediaKind(media.mime) === "video" ? (
        <video src={url} controls playsInline className="size-full object-cover" />
      ) : (
        <a href={url} download={media.name} aria-label={`Save ${media.name}`}>
          {/* A local blob, which the Next image optimiser cannot read. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={media.name} className="size-full object-cover" />
        </a>
      )}
    </div>
  );
}

export function ContactInfo({ thread, onClose, onSearch, onToggle, onTimer, onBlock, onUnblock, onReset, onCall, onGroupOrder, group, loadSecurityCode }: {
  thread: ChatThreadItem;
  onClose: () => void;
  onSearch: () => void;
  onToggle: (key: "pinned" | "muted" | "archived") => void;
  /** Seconds new messages should last; 0 keeps them. */
  onTimer: (seconds: number) => void;
  onBlock: () => void;
  onUnblock: () => void;
  onReset: () => void;
  onCall?: (video: boolean) => void;
  onGroupOrder?: () => void;
  /** For a group: its name, members and leaving, in place of a person's name and number. */
  group?: ReactNode;
  loadSecurityCode: () => Promise<string>;
}) {
  const [code, setCode] = useState(false);
  const [reporting, setReporting] = useState(false);

  const shared = thread.messages.flatMap((message) => (message.media && !message.deleted ? [message.media] : []));
  const visual = shared.filter((media) => ["image", "video"].includes(mediaKind(media.mime)) && !isStickerName(media.name));
  const files = shared.filter((media) => !["image", "video"].includes(mediaKind(media.mime)));
  const named = thread.phone && thread.title !== thread.phone;

  return (
    <div role="dialog" aria-label={group ? "Group info" : "Contact info"} data-private="conversation" className="fixed inset-0 z-40 overflow-y-auto bg-shade-950 text-shade-100">
      <div className="mx-auto flex min-h-full max-w-lg flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-shade-800 bg-shade-950 px-2">
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Back to chat" className="size-9 text-shade-300 hover:bg-shade-800">
            <ArrowLeft className="size-5" />
          </Button>
          <h2 className="text-base font-semibold text-white">{group ? "Group info" : "Contact info"}</h2>
        </header>

        <section className="flex flex-col items-center gap-2 px-4 py-6 text-center">
          {!group && <ThreadAvatar className="size-28" initials={thread.avatarInitials} image={thread.avatar} />}
          {!group && <p className="max-w-full text-xl font-semibold break-words text-white">{thread.title}</p>}
          {!group && thread.phone && <p className="text-sm text-shade-400">{named ? thread.phone : "MsgMart number"}</p>}
          {onCall && (
            <div className="mt-2 flex gap-3">
              <Button type="button" variant="outline" onClick={() => onCall(false)} className="gap-2 border-shade-700 bg-shade-900 text-shade-200">
                <Phone className="size-4" /> Voice
              </Button>
              <Button type="button" variant="outline" onClick={() => onCall(true)} className="gap-2 border-shade-700 bg-shade-900 text-shade-200">
                <Video className="size-4" /> Video
              </Button>
            </div>
          )}
        </section>

        {group && <section className="border-t border-shade-800 pt-3">{group}</section>}

        <section className="border-t border-shade-800 px-4 py-3">
          <p className="mb-2 text-xs font-medium text-shade-400">Media and files · {shared.length}</p>
          {shared.length === 0 && <p className="text-sm text-shade-500">Photos, videos and files you share will show here.</p>}
          {visual.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5">
              {visual.map((media) => <Thumb key={media.mediaId} media={media} />)}
            </div>
          )}
          {files.length > 0 && (
            <ul className="mt-2 space-y-1">
              {files.map((media) => (
                <li key={media.mediaId} className="flex items-center gap-2 rounded-lg bg-shade-900 p-2 text-xs">
                  <FileText className="size-4 shrink-0 text-shade-400" />
                  <span className="min-w-0 flex-1 truncate">{media.name}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-t border-shade-800 py-1">
          {onGroupOrder && (
            <button type="button" className={row} onClick={onGroupOrder}>
              <ShoppingCart className="size-4" /> Group order
            </button>
          )}
          <button type="button" className={row} onClick={onSearch}>
            <Search className="size-4" /> Search in chat
          </button>
          <button type="button" className={row} onClick={() => onToggle("pinned")}>
            <Pin className="size-4" /> {thread.pinned ? "Unpin chat" : "Pin chat"}
          </button>
          <button type="button" className={row} onClick={() => onToggle("muted")}>
            <BellOff className="size-4" /> {thread.muted ? "Unmute notifications" : "Mute notifications"}
          </button>
          <button type="button" className={row} onClick={() => onToggle("archived")}>
            <Archive className="size-4" /> {thread.archived ? "Unarchive chat" : "Archive chat"}
          </button>
          <label className={row}>
            <Timer className="size-4" />
            Disappearing messages
            <select
              aria-label="Disappearing messages"
              value={thread.timer ?? 0}
              onChange={(event) => onTimer(Number(event.target.value))}
              className="ml-auto rounded bg-shade-800 text-xs text-shade-200"
            >
              {TIMER_CHOICES.map((choice) => (
                <option key={choice.seconds} value={choice.seconds}>{choice.label}</option>
              ))}
            </select>
          </label>
          {thread.peerId && !group && (
            <button type="button" className={row} onClick={() => setCode(true)}>
              <Lock className="size-4" /> Security code
            </button>
          )}
        </section>

        <section className="border-t border-shade-800 py-1">
          <button type="button" className={row} onClick={() => window.confirm("Delete this chat from this device? The other person keeps their copy.") && onReset()}>
            <RotateCcw className="size-4" /> Reset chat
          </button>
          {thread.peerId && !group && (
            <>
              <button type="button" className={`${row} text-rose-300`} onClick={() => setReporting(true)}>
                <Flag className="size-4" /> Report {thread.title}
              </button>
              <button type="button" className={`${row} text-rose-300`} onClick={thread.blocked ? onUnblock : onBlock}>
                <Ban className="size-4" /> {thread.blocked ? `Unblock ${thread.title}` : `Block ${thread.title}`}
              </button>
            </>
          )}
        </section>
      </div>

      {code && <SecurityCode key={thread.id} load={loadSecurityCode} name={thread.title} onClose={() => setCode(false)} />}
      {reporting && thread.peerId && <ReportDialog kind="user" targetId={thread.peerId} onClose={() => setReporting(false)} />}
    </div>
  );
}
