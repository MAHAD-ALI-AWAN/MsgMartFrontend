"use client";

import { useEffect, useState } from "react";
import { Fingerprint, Lock as LockIcon } from "lucide-react";
import { Splash } from "@/components/Splash";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { opens, type Lock } from "@/lib/e2ee/app-lock";
import { fingerprintAvailable, fingerprintSetting, verifyFingerprint } from "@/lib/biometric";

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
  const [finger, setFinger] = useState(false);
  // While the phone is still asking for the fingerprint at start-up, the PIN screen is not shown yet.
  const [asking, setAsking] = useState(true);

  const hash = lock?.hash;
  useEffect(() => {
    // Only when the setting is on. The phone may already have checked before the app showed.
    void Promise.all([fingerprintAvailable(), fingerprintSetting()]).then(([available, setting]) => {
      setFinger(available && setting.enabled);
      if (setting.startUnlocked && hash) setUnlocked(hash);
      setAsking(setting.asking);
    });
    const done = () => hash && setUnlocked(hash);
    const failed = () => setAsking(false);
    window.addEventListener("msgmart:native-unlocked", done);
    window.addEventListener("msgmart:native-failed", failed);
    return () => {
      window.removeEventListener("msgmart:native-unlocked", done);
      window.removeEventListener("msgmart:native-failed", failed);
    };
  }, [hash, setUnlocked]);

  const tryFinger = () =>
    void verifyFingerprint("Unlock MsgMart").then((ok) => {
      if (ok && lock) setUnlocked(lock.hash);
    });

  // The phone asks for the fingerprint as soon as the lock appears. Right after the app starts the
  // phone may refuse at once, so a refusal that comes back immediately is tried again.
  useEffect(() => {
    if (!finger || !locked || !hash) return;
    let active = true;
    const ask = (tries: number) => {
      const started = Date.now();
      void verifyFingerprint("Unlock MsgMart").then((ok) => {
        if (!active) return;
        if (ok) setUnlocked(hash);
        else if (tries > 0 && Date.now() - started < 1000) setTimeout(() => active && ask(tries - 1), 800);
      });
    };
    const first = setTimeout(() => ask(2), 400);
    return () => {
      active = false;
      clearTimeout(first);
    };
  }, [finger, locked, hash, setUnlocked]);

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
        <div role="dialog" aria-label="MsgMart is locked" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-shade-950 p-6 text-shade-100 app-backdrop">
          {asking ? <Splash /> : <>
          <LockIcon className="size-8 text-brand-400" />
          <p className="text-lg font-semibold">MsgMart is locked</p>
          <form onSubmit={submit} className="flex gap-2">
            <Input autoFocus type="password" inputMode="numeric" value={pin} onChange={(event) => setPin(event.target.value)} aria-label="PIN" placeholder="PIN" className="w-40 border-shade-800 bg-shade-900 text-white" />
            <Button type="submit" className="bg-brand-600 text-white hover:bg-brand-500">Unlock</Button>
          </form>
          {finger && (
            <button type="button" onClick={tryFinger} aria-label="Unlock with fingerprint" className="flex items-center gap-2 rounded-full bg-shade-900 px-4 py-2 text-sm text-brand-300">
              <Fingerprint className="size-5" /> Use fingerprint
            </button>
          )}
          {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
          <button type="button" onClick={onForgot} className="text-xs text-shade-500 underline">
            Forgot PIN: delete chats on this device and sign out
          </button>
          </>}
        </div>
      )}
    </>
  );
}
