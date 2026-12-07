"use client";

// Small dialogs that choose people or chats: forwarding and groups.
import { useState } from "react";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ChatThreadItem } from "@/data/chats";
import { ThreadAvatar } from "./ThreadAvatar";

export const dialogClass = "max-w-sm border-zinc-800 bg-zinc-950 text-zinc-100";
const row = "flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-zinc-900";

export function ForwardDialog({ open, chats, onPick, onClose }: {
  open: boolean;
  chats: ChatThreadItem[];
  onPick: (thread: ChatThreadItem) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="text-base text-white">Forward to</DialogTitle>
          <DialogDescription className="text-xs text-zinc-400">It is encrypted again for the chat you choose.</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 overflow-y-auto">
          {chats.length === 0 && <p className="text-sm text-zinc-500">No other chats yet.</p>}
          {chats.map((thread) => (
            <button key={thread.id} type="button" className={row} onClick={() => onPick(thread)}>
              <ThreadAvatar className="size-8" initials={thread.avatarInitials} image={thread.avatar} />
              <span className="truncate">{thread.title}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function NewGroup({ contacts, onCreate }: {
  contacts: ChatThreadItem[];
  /** Resolves with an error to show, or nothing once the group is open. */
  onCreate: (name: string, memberIds: number[]) => Promise<string | void>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (contacts.length === 0) return null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await onCreate(name.trim(), picked);
    setBusy(false);
    if (problem) return setError(problem);
    setOpen(false);
    setName("");
    setPicked([]);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-emerald-500/40">
        <Users className="size-4 text-emerald-400" />
        New group
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className="text-base text-white">New group</DialogTitle>
            <DialogDescription className="text-xs text-zinc-400">You can add people who have accepted your messages.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="Group name" aria-label="Group name" className="border-zinc-800 bg-zinc-900 text-white" />
            <div className="max-h-56 overflow-y-auto">
              {contacts.map((thread) => (
                <label key={thread.id} className={row}>
                  <input
                    type="checkbox"
                    className="size-4 accent-emerald-500"
                    checked={picked.includes(thread.peerId!)}
                    onChange={(event) => setPicked((prev) => (event.target.checked ? [...prev, thread.peerId!] : prev.filter((id) => id !== thread.peerId)))}
                  />
                  <span className="truncate">{thread.title}</span>
                </label>
              ))}
            </div>
            {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
            <Button type="submit" disabled={busy || !name.trim() || picked.length === 0} className="w-full bg-emerald-600 text-white hover:bg-emerald-500">
              Create group
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function GroupInfo({ open, onClose, thread, myId, contacts, onChange }: {
  open: boolean;
  onClose: () => void;
  thread: ChatThreadItem;
  myId: number;
  contacts: ChatThreadItem[];
  onChange: (action: "add" | "remove" | "leave" | "rename", extra?: { userId?: number; name?: string }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const admin = thread.adminId === myId && !thread.left;
  const members = thread.members ?? [];
  const addable = contacts.filter((contact) => !members.some((member) => member.userId === contact.peerId));
  const run = (...args: Parameters<typeof onChange>) => {
    setError("");
    onChange(...args).catch((problem: Error) => setError(problem.message));
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="truncate text-base text-white">{thread.title}</DialogTitle>
          <DialogDescription className="text-xs text-zinc-400">
            {members.length} members. Messages are encrypted separately for each one.
          </DialogDescription>
        </DialogHeader>
        {admin && (
          <form
            className="flex gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              run("rename", { name: name.trim() });
              setName("");
            }}
          >
            <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="New group name" aria-label="New group name" className="h-8 border-zinc-800 bg-zinc-900 text-xs text-white" />
            <Button type="submit" size="sm" disabled={!name.trim()} className="bg-emerald-600 text-white">Rename</Button>
          </form>
        )}
        <div className="max-h-56 overflow-y-auto">
          {members.map((member) => (
            <div key={member.userId} className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
              <span className="truncate">
                {member.userId === myId ? "You" : member.name || member.phone}
                {member.userId === thread.adminId && <span className="ml-2 text-[11px] text-emerald-400">Admin</span>}
              </span>
              {admin && member.userId !== myId && (
                <Button type="button" variant="ghost" size="xs" className="text-rose-300" onClick={() => run("remove", { userId: member.userId })}>Remove</Button>
              )}
            </div>
          ))}
          {admin && addable.map((contact) => (
            <div key={contact.id} className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm text-zinc-400">
              <span className="truncate">{contact.title}</span>
              <Button type="button" variant="ghost" size="xs" className="text-emerald-300" onClick={() => run("add", { userId: contact.peerId })}>Add</Button>
            </div>
          ))}
        </div>
        {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
        {!thread.left && (
          <Button type="button" variant="outline" className="border-rose-500/40 bg-zinc-900 text-rose-300" onClick={() => run("leave")}>
            Leave group
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
