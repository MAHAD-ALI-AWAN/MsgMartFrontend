"use client";

import { useState } from "react";
import { ImagePlus, Plus, X } from "lucide-react";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { liveStatuses, type Status } from "@/lib/e2ee/statuses";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";
import { dialogClass } from "./PickDialog";
import { StatusViewer } from "./StatusViewer";
import { ThreadAvatar } from "./ThreadAvatar";

const clock = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const row = "flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-shade-900";

function Compose({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { contacts, postStatus, secure } = useMessaging();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNote("Encrypting and sharing...");
    try {
      await postStatus(text.trim(), file ?? undefined);
      setText("");
      setFile(null);
      setNote("");
      onClose();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The status could not be shared.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="text-base text-white">New status</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">
            Shared with your {contacts.length} {contacts.length === 1 ? "contact" : "contacts"} for 24 hours, end-to-end encrypted.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={post} className="space-y-3">
          <Input value={text} onChange={(event) => setText(event.target.value)} maxLength={700} placeholder="What's new?" aria-label="Status text" className="border-shade-800 bg-shade-900 text-white" />
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-sm text-brand-300">
              <ImagePlus className="size-4" />
              <span className="max-w-40 truncate">{file ? file.name : "Photo or video"}</span>
              <input type="file" accept="image/*,video/*" className="sr-only" data-testid="status-file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </label>
            {file && (
              <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="text-shade-400">
                <X className="size-4" />
              </button>
            )}
            <Button type="submit" disabled={busy || secure.status !== "ready" || (!text.trim() && !file)} className="ml-auto bg-brand-600 text-white hover:bg-brand-500">
              Share
            </Button>
          </div>
          {secure.status !== "ready" && <p className="text-xs text-amber-300">Secure messaging is not ready on this device yet. Check Settings, and close MsgMart in other tabs.</p>}
          {note && <p className="text-xs text-shade-300" role="status">{note}</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** My status on top, then what contacts shared today. */
export function StatusPanel({ onReply }: { onReply: (authorId: number, status: Status, text: string) => void }) {
  const { statuses, contacts } = useMessaging();
  const now = useNow();
  const [composing, setComposing] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);

  const live = liveStatuses(statuses, now).sort((a, b) => a.createdAt - b.createdAt);
  const mine = live.filter((status) => status.authorId === 0);
  const authors = [...new Set(live.filter((status) => status.authorId !== 0).map((status) => status.authorId))].map((id) => {
    const items = live.filter((status) => status.authorId === id);
    const contact = contacts.find((thread) => thread.peerId === id);
    return { id, items, name: contact?.title ?? items[0].author, avatar: contact?.avatar, unseen: items.some((item) => !item.seen) };
  });
  const open = authors.find((author) => author.id === viewing);

  const entry = (author: (typeof authors)[number]) => (
    <button key={author.id} type="button" className={row} onClick={() => setViewing(author.id)}>
      <span className={cn("rounded-full border-2 p-0.5", author.unseen ? "border-brand-400" : "border-shade-700")}>
        <ThreadAvatar className="size-10" initials={author.name.slice(0, 2).toUpperCase()} image={author.avatar} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-white">{author.name}</span>
        <span className="block text-xs text-shade-500">{clock(author.items[author.items.length - 1].createdAt)}</span>
      </span>
    </button>
  );
  const heading = (title: string) => <p className="px-4 pt-3 pb-1 text-xs font-medium text-shade-500">{title}</p>;

  return (
    <Panel title="Status">
      <div className="flex items-center">
        <button type="button" className={row} onClick={() => (mine.length ? setViewing(0) : setComposing(true))}>
          <span className={cn("rounded-full border-2 p-0.5", mine.length ? "border-brand-400" : "border-transparent")}>
            <ThreadAvatar className="size-10" initials="Me" />
          </span>
          <span>
            <span className="block text-sm font-medium text-white">My status</span>
            <span className="block text-xs text-shade-500">{mine.length ? clock(mine[mine.length - 1].createdAt) : "Tap to add a status update"}</span>
          </span>
        </button>
        <button type="button" onClick={() => setComposing(true)} aria-label="Add status" className="mr-3 rounded-full bg-brand-600 p-1.5 text-white">
          <Plus className="size-4" />
        </button>
      </div>

      {authors.some((author) => author.unseen) && heading("Recent updates")}
      {authors.filter((author) => author.unseen).map(entry)}
      {authors.some((author) => !author.unseen) && heading("Viewed updates")}
      {authors.filter((author) => !author.unseen).map(entry)}
      {authors.length === 0 && <p className="px-4 py-6 text-center text-xs text-shade-500">No updates from your contacts yet.</p>}

      <Compose open={composing} onClose={() => setComposing(false)} />
      {viewing === 0 && mine.length > 0 && <StatusViewer title="My status" items={mine} own onClose={() => setViewing(null)} onReply={() => undefined} />}
      {open && (
        <StatusViewer
          key={open.id}
          title={open.name}
          items={open.items}
          onClose={() => setViewing(null)}
          onReply={(status, text) => {
            setViewing(null);
            onReply(open.id, status, text);
          }}
        />
      )}
    </Panel>
  );
}
