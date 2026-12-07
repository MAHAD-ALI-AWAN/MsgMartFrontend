"use client";

import { useEffect, useState } from "react";
import { Lock as LockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { opens, type Lock } from "@/lib/e2ee/app-lock";

// Locked again after being out of sight this long.
const AWAY_MS = 60 * 1000;

export function LockScreen({ lock, unlocked, setUnlocked, onForgot, children }: {
  lock: Lock | null;
  /** The hash of the lock opened during this visit. */
  unlocked: string;
  setUnlocked: (hash: string) => void;
  onForgot: () => void;
  children: React.ReactNode;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const locked = Boolean(lock) && unlocked !== lock!.hash;

  useEffect(() => {
    let hiddenAt = 0;
    const watch = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) setUnlocked("");
    };
    document.addEventListener("visibilitychange", watch);
    return () => document.removeEventListener("visibilitychange", watch);
  }, [setUnlocked]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (await opens(lock!, pin)) {
      setUnlocked(lock!.hash);
      setError("");
    } else {
      setError("Wrong PIN.");
    }
    setPin("");
  }

  return (
    <>
      <div className="contents" inert={locked}>
        {children}
      </div>
      {locked && (
        <div role="dialog" aria-label="MsgMart is locked" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-zinc-950 p-6 text-zinc-100">
          <LockIcon className="size-8 text-emerald-400" />
          <p className="text-lg font-semibold">MsgMart is locked</p>
          <form onSubmit={submit} className="flex gap-2">
            <Input autoFocus type="password" inputMode="numeric" value={pin} onChange={(event) => setPin(event.target.value)} aria-label="PIN" placeholder="PIN" className="w-40 border-zinc-800 bg-zinc-900 text-white" />
            <Button type="submit" className="bg-emerald-600 text-white hover:bg-emerald-500">Unlock</Button>
          </form>
          {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
          <button type="button" onClick={onForgot} className="text-xs text-zinc-500 underline">
            Forgot PIN: delete chats on this device and sign out
          </button>
        </div>
      )}
    </>
  );
}
