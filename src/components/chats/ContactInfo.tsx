"use client";

// Contact info for a chat with one person, like WhatsApp's: photo, name, number, shared media and settings.
import { useEffect, useState, type ReactNode } from "react";
import { Archive, ArrowLeft, Lock as LockIcon, Ban, BellOff, ChevronRight, Download, FileText, Flag, Loader2, Lock, Phone, Pin, Play, RotateCcw, Search, Trash2, ShoppingCart, Timer, Video, X } from "lucide-react";
import { ReportDialog } from "@/components/ReportDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
type Open = (media: MediaInfo, url: string) => void;

function Thumb({ media, onOpen, className = "" }: { media: MediaInfo; onOpen: Open; className?: string }) {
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
  const video = mediaKind(media.mime) === "video";
  return (
    <div className={`aspect-square overflow-hidden rounded-lg bg-shade-900 ${className}`}>
      {!current ? (
        <span className="flex size-full items-center justify-center"><Loader2 className="size-4 animate-spin text-shade-500" /></span>
      ) : !url ? (
        <span className="flex size-full items-center justify-center p-1 text-center text-[10px] text-shade-500">Unavailable</span>
      ) : (
        <button type="button" onClick={() => onOpen(media, url)} aria-label={`Open ${media.name}`} className="relative block size-full">
          {video ? (
            <video src={url} muted playsInline preload="metadata" className="size-full object-cover" />
          ) : (
            // A local blob, which the Next image optimiser cannot read.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={media.name} className="size-full object-cover" />
          )}
          {video && <span className="absolute inset-0 flex items-center justify-center bg-black/25"><Play className="size-6 fill-white text-white" /></span>}
        </button>
      )}
    </div>
  );
}

/** Full-screen look at one picture or video, with a save button. */
function Viewer({ media, url, onClose }: { media: MediaInfo; url: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-label={media.name} className="fixed inset-0 z-[60] flex flex-col bg-black">
      <div className="flex h-14 items-center justify-between px-2">
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="size-9 text-white hover:bg-white/10"><X className="size-5" /></Button>
        <a href={url} download={media.name} aria-label={`Save ${media.name}`} className="flex size-9 items-center justify-center rounded-md text-white hover:bg-white/10"><Download className="size-5" /></a>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        {mediaKind(media.mime) === "video" ? (
          <video src={url} controls autoPlay playsInline className="max-h-full max-w-full" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={media.name} className="max-h-full max-w-full object-contain" />
        )}
      </div>
    </div>
  );
}

/** Every picture, video and file of the chat, in two tabs like WhatsApp. */
function AllMedia({ visual, files, onOpen, onClose }: { visual: MediaInfo[]; files: MediaInfo[]; onOpen: Open; onClose: () => void }) {
  const [tab, setTab] = useState<"media" | "files">(visual.length || !files.length ? "media" : "files");
  const tabs = [["media", `Media · ${visual.length}`], ["files", `Files · ${files.length}`]] as const;
  return (
    <div role="dialog" aria-label="Media and files" className="fixed inset-0 z-50 overflow-y-auto bg-shade-950 text-shade-100">
      <div className="mx-auto flex min-h-full max-w-lg flex-col">
        <header className="sticky top-0 z-10 border-b border-shade-800 bg-shade-950">
          <div className="flex h-14 items-center gap-2 px-2">
            <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Back" className="size-9 text-shade-300 hover:bg-shade-800"><ArrowLeft className="size-5" /></Button>
            <h2 className="text-base font-semibold text-white">Media and files</h2>
          </div>
          <div className="flex">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={tab === key}
                className={`flex-1 border-b-2 py-2 text-sm ${tab === key ? "border-white font-medium text-white" : "border-transparent text-shade-400"}`}>{label}</button>
            ))}
          </div>
        </header>
        {tab === "media" ? (
          visual.length ? (
            <div className="grid grid-cols-3 gap-1 p-1">{visual.map((media) => <Thumb key={media.mediaId} media={media} onOpen={onOpen} className="rounded-none" />)}</div>
          ) : <p className="p-6 text-center text-sm text-shade-500">No photos or videos yet.</p>
        ) : files.length ? (
          <ul className="space-y-1 p-3">
            {files.map((media) => (
              <li key={media.mediaId} className="flex items-center gap-2 rounded-lg bg-shade-900 p-3 text-sm">
                <FileText className="size-5 shrink-0 text-shade-400" />
                <span className="min-w-0 flex-1 truncate">{media.name}</span>
              </li>
            ))}
          </ul>
        ) : <p className="p-6 text-center text-sm text-shade-500">No files yet.</p>}
      </div>
    </div>
  );
}

/** Bottom sheet for picking how long new messages last. */
function TimerSheet({ value, onPick, onClose }: { value: number; onPick: (seconds: number) => void; onClose: () => void }) {
  return (
    <div role="dialog" aria-label="Disappearing messages" className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div className="mx-auto w-full max-w-lg rounded-t-2xl bg-shade-900 pb-4" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-shade-700" />
        <h3 className="px-5 pt-4 text-base font-semibold text-white">Disappearing messages</h3>
        <p className="px-5 pt-1 pb-3 text-xs text-shade-400">New messages in this chat will disappear after the time you choose. Messages already sent stay as they are.</p>
        <ul>
          {TIMER_CHOICES.map((choice) => {
            const on = choice.seconds === value;
            return (
              <li key={choice.seconds}>
                <button type="button" role="radio" aria-checked={on} onClick={() => { onPick(choice.seconds); onClose(); }}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left text-sm text-shade-100 hover:bg-shade-800">
                  <span className={`flex size-5 items-center justify-center rounded-full border-2 ${on ? "border-emerald-400" : "border-shade-600"}`}>
                    {on && <span className="size-2.5 rounded-full bg-emerald-400" />}
                  </span>
                  <span className={on ? "font-medium text-white" : ""}>{choice.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function ContactInfo({ thread, onClose, onSearch, onToggle, onLock, onTimer, onBlock, onUnblock, onClear, onReset, onCall, onGroupOrder, group, loadSecurityCode }: {
  thread: ChatThreadItem;
  onClose: () => void;
  onSearch: () => void;
  onToggle: (key: "pinned" | "muted" | "archived") => void;
  /** Hides the chat in "Locked chats", or brings it back. */
  onLock: () => void;
  /** Seconds new messages should last; 0 keeps them. */
  onTimer: (seconds: number) => void;
  onBlock: () => void;
  onUnblock: () => void;
  /** Removes the messages; the chat stays. */
  onClear: () => void;
  /** Removes the chat from the list, here and from the backup. */
  onReset: () => void;
  onCall?: (video: boolean) => void;
  onGroupOrder?: () => void;
  /** For a group: its name, members and leaving, in place of a person's name and number. */
  group?: ReactNode;
  loadSecurityCode: () => Promise<string>;
}) {
  const [code, setCode] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [allMedia, setAllMedia] = useState(false);
  const [timerSheet, setTimerSheet] = useState(false);
  const [asking, setAsking] = useState<"clear" | "delete" | null>(null);
  const [viewing, setViewing] = useState<{ media: MediaInfo; url: string } | null>(null);
  const open: Open = (media, url) => setViewing({ media, url });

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

        <section className="border-t border-shade-800 py-3">
          <button type="button" disabled={shared.length === 0} onClick={() => setAllMedia(true)} className="flex w-full items-center px-4 pb-2 text-left text-sm text-shade-200 disabled:cursor-default">
            <span className="font-medium">Media and files</span>
            <span className="ml-auto flex items-center gap-1 text-xs text-shade-400">{shared.length}{shared.length > 0 && <ChevronRight className="size-4" />}</span>
          </button>
          {shared.length === 0 && <p className="px-4 text-sm text-shade-500">Photos, videos and files you share will show here.</p>}
          {visual.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto px-4 pb-1">
              {visual.slice(0, 8).map((media) => <Thumb key={media.mediaId} media={media} onOpen={open} className="size-24 shrink-0" />)}
              {visual.length > 8 && (
                <button type="button" onClick={() => setAllMedia(true)} className="flex size-24 shrink-0 flex-col items-center justify-center rounded-lg bg-shade-900 text-xs text-shade-300">
                  <ChevronRight className="size-5" /> {visual.length - 8} more
                </button>
              )}
            </div>
          )}
          {files.length > 0 && (
            <button type="button" onClick={() => { setAllMedia(true); }} className="mx-4 mt-2 flex w-[calc(100%-2rem)] items-center gap-2 rounded-lg bg-shade-900 p-2 text-left text-xs text-shade-200">
              <FileText className="size-4 shrink-0 text-shade-400" />
              <span className="min-w-0 flex-1 truncate">{files.length === 1 ? files[0].name : `${files.length} files`}</span>
              <ChevronRight className="size-4 text-shade-500" />
            </button>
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
          <button type="button" className={row} onClick={onLock}>
            <LockIcon className="size-4" /> {thread.locked ? "Unlock chat" : "Lock chat"}
          </button>
          <button type="button" className={row} onClick={() => onToggle("archived")}>
            <Archive className="size-4" /> {thread.archived ? "Unarchive chat" : "Archive chat"}
          </button>
          <button type="button" className={row} onClick={() => setTimerSheet(true)}>
            <Timer className="size-4" />
            Disappearing messages
            <span className="ml-auto flex items-center gap-1 text-xs text-shade-400">
              {TIMER_CHOICES.find((choice) => choice.seconds === (thread.timer ?? 0))?.label ?? "Off"}
              <ChevronRight className="size-4" />
            </span>
          </button>
          {thread.peerId && !group && (
            <button type="button" className={row} onClick={() => setCode(true)}>
              <Lock className="size-4" /> Security code
            </button>
          )}
        </section>

        <section className="border-t border-shade-800 py-1">
          <button type="button" className={row} onClick={() => setAsking("clear")}>
            <RotateCcw className="size-4" /> Clear chat
          </button>
          {/* A group you are still in cannot be deleted from here: you leave it first. */}
          {!(thread.groupId && !thread.left) && (
            <button type="button" className={`${row} text-rose-300`} onClick={() => setAsking("delete")}>
              <Trash2 className="size-4" /> Delete chat
            </button>
          )}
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

      {allMedia && <AllMedia visual={visual} files={files} onOpen={open} onClose={() => setAllMedia(false)} />}
      {timerSheet && <TimerSheet value={thread.timer ?? 0} onPick={onTimer} onClose={() => setTimerSheet(false)} />}
      {viewing && <Viewer media={viewing.media} url={viewing.url} onClose={() => setViewing(null)} />}
      <Dialog open={asking !== null} onOpenChange={(value) => !value && setAsking(null)}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">{asking === "delete" ? "Delete this chat?" : "Clear this chat?"}</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">
              {asking === "delete"
                ? "The chat goes from your list, from this phone and from your backup. The other person keeps their copy. This cannot be undone."
                : "All messages go from this phone and from your backup, but the chat stays in your list. Others keep their copy. This cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="outline" className="border-shade-700 bg-shade-900 text-shade-200 hover:bg-shade-800" onClick={() => setAsking(null)}>Cancel</Button>
            <Button type="button" className="bg-rose-600 text-white hover:bg-rose-500" onClick={() => { const what = asking; setAsking(null); if (what === "delete") onReset(); else onClear(); }}>
              {asking === "delete" ? "Delete chat" : "Clear chat"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {code && <SecurityCode key={thread.id} load={loadSecurityCode} name={thread.title} onClose={() => setCode(false)} />}
      {reporting && thread.peerId && <ReportDialog kind="user" targetId={thread.peerId} onClose={() => setReporting(false)} />}
    </div>
  );
}
