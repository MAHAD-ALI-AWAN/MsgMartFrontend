"use client";

import { useState } from "react";
import { Lock, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SecureStatus } from "@/hooks/use-secure-chat";

interface NewChatProps {
  status: SecureStatus;
  /** Shown while waiting to be linked. */
  code: string;
  onUseOnly: () => void;
  onRelink: () => void;
  /** Resolves with an error to show, or nothing once the chat is open. */
  onStart: (phone: string) => Promise<string | void>;
}

/** Starting a chat with another person, and why that may not be possible yet. */
export function NewChat({ status, code, onUseOnly, onRelink, onStart }: NewChatProps) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("+92");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (status === "signed-out") return null;

  if (status === "pending") {
    return (
      <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-100">
        <p>Link this device: on your other device open Settings, then Linked devices, and approve the code</p>
        <p className="text-center font-mono text-lg tracking-widest" data-testid="link-code">{code}</p>
        <p className="text-emerald-100/70">No other device any more? Use only this one; the others are signed out.</p>
        <Button type="button" size="xs" onClick={onUseOnly} className="bg-emerald-600 text-white hover:bg-emerald-500">
          Use only this device
        </Button>
      </div>
    );
  }
  if (status === "removed") {
    return (
      <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-100">
        <p>This device was removed from your account.</p>
        <Button type="button" size="xs" onClick={onRelink} className="bg-emerald-600 text-white hover:bg-emerald-500">
          Link again
        </Button>
      </div>
    );
  }
  if (status !== "ready") {
    const note = {
      starting: "Setting up secure messaging...",
      "other-tab": "Messages are open in another tab.",
      error: "Secure messaging could not start. Reload to try again.",
    }[status];
    return <p className="text-[11px] text-zinc-500" role="status">{note}</p>;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await onStart(phone);
    setBusy(false);
    if (problem) setError(problem);
    else setOpen(false);
  }

  return open ? (
    <form onSubmit={submit} className="space-y-1.5">
      <div className="flex gap-1.5">
        <Input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="tel"
          aria-label="Their phone number, with country code"
          className="h-8 border-zinc-800 bg-zinc-900 text-xs text-white"
          autoFocus
        />
        <Button type="submit" size="sm" disabled={busy || phone.replace(/\D/g, "").length < 7} className="bg-emerald-600 text-white hover:bg-emerald-500">
          Chat
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)} className="text-zinc-400">
          Cancel
        </Button>
      </div>
      {error && <p className="text-[11px] text-rose-300" role="alert">{error}</p>}
    </form>
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-emerald-500/40">
      <span className="flex items-center gap-2">
        <MessageSquarePlus className="size-4 text-emerald-400" />
        New chat
      </span>
      <Lock className="size-3 text-zinc-500" />
    </button>
  );
}
