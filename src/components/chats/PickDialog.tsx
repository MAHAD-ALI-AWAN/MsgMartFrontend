"use client";

// Small dialogs that choose people or chats: forwarding and groups.
import { ReportDialog } from "@/components/ReportDialog";
import { useState } from "react";
import { Camera, LogOut, Pencil, Trash2, UserPlus } from "lucide-react";
import type { GroupAction } from "@/components/messaging/MessagingProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ChatThreadItem } from "@/data/chats";
import { toAvatar } from "@/lib/avatar";
import { ThreadAvatar } from "./ThreadAvatar";

export const dialogClass = "max-w-sm border-shade-800 bg-shade-950 text-shade-100";
const row = "flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-shade-900";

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
          <DialogDescription className="text-xs text-shade-400">It is encrypted again for the chat you choose.</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 overflow-y-auto">
          {chats.length === 0 && <p className="text-sm text-shade-500">No other chats yet.</p>}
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

/** Group info, like WhatsApp's: icon, name, members, and leaving. */
export function GroupInfo({ open, onClose, thread, myId, contacts, onChange, onDelete }: {
  open: boolean;
  onClose: () => void;
  thread: ChatThreadItem;
  myId: number;
  contacts: ChatThreadItem[];
  onChange: (action: GroupAction, extra?: { userId?: number; name?: string; avatar?: string }) => Promise<void>;
  onDelete: () => void;
}) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  /** The member being reported; this dialog steps aside meanwhile. */
  const [reporting, setReporting] = useState<number | null>(null);
  const admin = thread.adminId === myId && !thread.left;
  const members = thread.members ?? [];
  const addable = contacts.filter((contact) => !members.some((member) => member.userId === contact.peerId));
  const run = (...args: Parameters<typeof onChange>) => {
    setError("");
    onChange(...args).catch((problem: Error) => setError(problem.message));
  };

  if (open && reporting !== null) return <ReportDialog kind="user" targetId={reporting} onClose={() => setReporting(null)} />;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader className="sr-only">
          <DialogTitle>Group info</DialogTitle>
          <DialogDescription>Messages are encrypted separately for each member.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-2 text-center">
          <label className={admin ? "group relative cursor-pointer" : "relative"} title={admin ? "Change group icon" : undefined}>
            <ThreadAvatar className="size-24" initials={thread.avatarInitials} image={thread.avatar} />
            {admin && (
              <>
                <span className="absolute right-0 bottom-0 rounded-full bg-brand-600 p-1.5 text-white">
                  <Camera className="size-4" />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="Change group icon"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) toAvatar(file).then((avatar) => run("photo", { avatar })).catch(() => setError("That picture could not be read."));
                  }}
                />
              </>
            )}
          </label>
          {renaming ? (
            <form
              className="flex w-full gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                run("rename", { name: name.trim() });
                setRenaming(false);
              }}
            >
              <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} autoFocus aria-label="Group name" className="h-9 border-shade-800 bg-shade-900 text-sm text-white" />
              <Button type="submit" size="sm" disabled={!name.trim()} className="bg-brand-600 text-white">Save</Button>
            </form>
          ) : (
            <p className="flex items-center gap-2 text-lg font-semibold text-white">
              <span className="truncate">{thread.title}</span>
              {admin && (
                <button type="button" aria-label="Change group name" onClick={() => { setName(thread.title); setRenaming(true); }} className="text-shade-400 hover:text-white">
                  <Pencil className="size-4" />
                </button>
              )}
            </p>
          )}
          <p className="text-xs text-shade-400">Group · {members.length} members</p>
          {admin && thread.avatar && (
            <button type="button" onClick={() => run("photo", { avatar: "" })} className="text-[11px] text-shade-500 hover:text-shade-300">Remove icon</button>
          )}
        </div>
        <div className="max-h-64 overflow-y-auto">
          {admin && addable.length > 0 && (
            <button type="button" className={row} onClick={() => setAdding((value) => !value)}>
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-600 text-white"><UserPlus className="size-4" /></span>
              Add member
            </button>
          )}
          {adding && addable.map((contact) => (
            <button key={contact.id} type="button" className={row} onClick={() => run("add", { userId: contact.peerId })}>
              <ThreadAvatar className="size-8" initials={contact.avatarInitials} image={contact.avatar} />
              <span className="truncate text-shade-300">{contact.title}</span>
              <span className="ml-auto text-xs text-brand-300">Add</span>
            </button>
          ))}
          {members.map((member) => (
            <div key={member.userId} className="flex items-center gap-3 px-2 py-1.5 text-sm">
              <ThreadAvatar className="size-8" initials={member.name ? member.name.slice(0, 2).toUpperCase() : member.phone.slice(-2)} />
              <span className="min-w-0 flex-1 truncate">{member.userId === myId ? "You" : member.name || member.phone}</span>
              {member.userId === thread.adminId && <span className="rounded bg-brand-500/15 px-1.5 py-0.5 text-[10px] text-brand-300">Group admin</span>}
              {member.userId !== myId && (
                <Button type="button" variant="ghost" size="xs" className="text-shade-400" onClick={() => setReporting(member.userId)}>Report</Button>
              )}
              {admin && member.userId !== myId && (
                <Button type="button" variant="ghost" size="xs" className="text-rose-300" onClick={() => run("remove", { userId: member.userId })}>Remove</Button>
              )}
            </div>
          ))}
        </div>
        {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
        {!thread.left && (
          <button type="button" className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-rose-300 hover:bg-shade-900" onClick={() => run("leave")}>
            <LogOut className="size-4" />
            Exit group
          </button>
        )}
        <button type="button" className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-rose-300 hover:bg-shade-900" onClick={onDelete}>
          <Trash2 className="size-4" />
          Delete group
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** The admin deletes a group for everyone; others exit it and remove it here. */
export function DeleteGroupDialog({ open, onClose, thread, myId, onDelete }: {
  open: boolean;
  onClose: () => void;
  thread: ChatThreadItem;
  myId: number;
  onDelete: (action?: "delete" | "leave") => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const admin = !thread.left && thread.adminId === myId;

  async function confirm() {
    // Without knowing who I am, an admin would only exit instead of deleting.
    if (!thread.left && !myId) return setError("Still connecting. Try again in a moment.");
    setBusy(true);
    setError("");
    try {
      await onDelete(thread.left ? undefined : admin ? "delete" : "leave");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The group could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
        <DialogHeader>
          <DialogTitle className="text-base text-white">Delete &quot;{thread.title}&quot;?</DialogTitle>
          <DialogDescription className="text-sm text-shade-400">
            {thread.left
              ? "The chat and its messages are removed from this device."
              : admin
                ? "The group is closed for every member, and its messages are removed from this device. This cannot be undone."
                : "You exit the group, and its messages are removed from this device."}
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} className="border-shade-700 bg-shade-900 text-shade-200">
            Cancel
          </Button>
          <Button type="button" onClick={confirm} disabled={busy} className="bg-rose-600 text-white hover:bg-rose-500">
            Delete group
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
