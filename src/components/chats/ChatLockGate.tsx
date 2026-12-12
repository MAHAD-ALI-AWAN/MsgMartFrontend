"use client";

// Locked chats open with a 4-digit PIN, or with the phone's fingerprint once a PIN is set.
import { useEffect, useRef, useState } from "react";
import { Fingerprint, Lock as LockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { makeLock, opens, type Lock } from "@/lib/e2ee/app-lock";
import { fingerprintAvailable, verifyFingerprint } from "@/lib/biometric";
import { readStored, writeStored } from "@/lib/local-store";
import { storeKey } from "@/lib/session";

const pinKey = (userKey: string) => storeKey(userKey, "chat-pin");
export const hasChatPin = (userKey: string) => Boolean(readStored<Lock | null>(pinKey(userKey), null));

/** Asks for the PIN (or sets one the first time), then calls onOpen. */
export function ChatLockGate({ open, userKey, onClose, onOpen }: { open: boolean; userKey: string; onClose: () => void; onOpen: () => void }) {
  const saved = open ? readStored<Lock | null>(pinKey(userKey), null) : null;
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [finger, setFinger] = useState(false);

  useEffect(() => {
    if (open) void fingerprintAvailable().then(setFinger);
  }, [open]);

  const reset = () => {
    setPin("");
    setAgain("");
    setError("");
  };
  const done = () => {
    reset();
    onOpen();
  };
  const fingerprint = () =>
    void verifyFingerprint("Open locked chats").then((ok) => {
      if (ok) done();
    });

  // Asked once when the box appears; after that only when "Use fingerprint" is tapped.
  const ready = open && Boolean(saved) && finger;
  const opened = useRef(onOpen);
  useEffect(() => {
    opened.current = onOpen;
  });
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void verifyFingerprint("Open locked chats").then((ok) => {
      if (ok && active) {
        setPin("");
        setAgain("");
        setError("");
        opened.current();
      }
    });
    return () => {
      active = false;
    };
  }, [ready]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saved) {
      if (await opens(saved, pin)) return done();
      setPin("");
      return setError("Wrong PIN.");
    }
    if (pin.length !== 4) return setError("Use exactly 4 digits.");
    if (pin !== again) return setError("The two PINs do not match.");
    writeStored(pinKey(userKey), await makeLock(pin));
    done();
  }

  const field = "border-shade-800 bg-shade-900 text-center text-lg tracking-[0.5em] text-white";
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) { reset(); onClose(); } }}>
      <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base text-white"><LockIcon className="size-4 text-brand-400" /> {saved ? "Locked chats" : "Set a PIN for locked chats"}</DialogTitle>
          <DialogDescription className="text-sm text-shade-400">
            {saved ? "Enter your 4-digit PIN to open them." : "Chats you lock are hidden from the list. Choose 4 digits to open them. You can also use your fingerprint."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input autoFocus type="password" inputMode="numeric" value={pin} onChange={(event) => { setPin(event.target.value.replace(/\D/g, "").slice(0, 4)); setError(""); }} placeholder="PIN" aria-label="PIN" className={field} />
          {!saved && <Input type="password" inputMode="numeric" value={again} onChange={(event) => { setAgain(event.target.value.replace(/\D/g, "").slice(0, 4)); setError(""); }} placeholder="Repeat PIN" aria-label="Repeat PIN" className={field} />}
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <Button type="submit" disabled={pin.length !== 4 || (!saved && again.length !== 4)} className="w-full bg-brand-600 text-white hover:bg-brand-500">{saved ? "Open" : "Set PIN"}</Button>
          {saved && finger && (
            <button type="button" onClick={fingerprint} className="flex w-full items-center justify-center gap-2 py-1 text-sm text-brand-300"><Fingerprint className="size-5" /> Use fingerprint</button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
