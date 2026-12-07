"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CloudUpload, History, Lock, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useThreadsStore } from "@/hooks/use-user-data";
import { isPeople } from "@/lib/e2ee/apply";
import { autoBackupOn, backUp as upload, backupCall as call, turnOffAutoBackup, turnOnAutoBackup, type Backup } from "@/lib/e2ee/auto-backup";
import { backupKey, openBackup } from "@/lib/e2ee/crypto-files";
import { mergeThreads } from "@/lib/e2ee/merge";
import { useIsClient } from "@/lib/local-store";
import { useSession, userKeyOf } from "@/lib/session";
import { cn } from "@/lib/utils";

const MIN_PASSWORD = 8;

export default function BackupPage() {
  const isClient = useIsClient();
  const session = useSession();
  const { threads, setThreads } = useThreadsStore();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const signedIn = Boolean(session?.accessToken);
  const people = threads.filter(isPeople);
  const userKey = userKeyOf(session);
  const [auto, setAuto] = useState(false);
  const [wantAuto, setWantAuto] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    call("backup-info", "GET")
      .then((response) => response.json())
      .then((info: { savedAt: string | null }) => active && setSavedAt(info.savedAt))
      .catch(() => undefined);
    autoBackupOn(userKey)
      .then((on) => active && setAuto(on))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [signedIn, userKey, version]);

  async function run(working: string, task: () => Promise<string>) {
    setBusy(true);
    setNote(working);
    try {
      setNote(await task());
      setPassword("");
      setRepeat("");
      setVersion((value) => value + 1);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const backUp = () =>
    run("Encrypting your chats...", async () => {
      // Encrypted here; the password never leaves this device.
      const count = wantAuto || auto
        ? await turnOnAutoBackup(userKey, password, threads)
        : await upload(threads, await backupKey(password));
      return `Backed up ${count} ${count === 1 ? "chat" : "chats"}.`;
    });

  const stopAuto = () =>
    run("Turning off...", async () => {
      await turnOffAutoBackup(userKey);
      setWantAuto(false);
      return "Daily backup is off.";
    });

  const restore = () =>
    run("Opening your backup...", async () => {
      const response = await call("backup", "GET");
      const data = await openBackup<Backup>(await response.arrayBuffer(), password);
      setThreads((prev) => mergeThreads(prev, data.threads));
      return `Restored ${data.threads.length} ${data.threads.length === 1 ? "chat" : "chats"}.`;
    });

  const remove = () =>
    run("Deleting...", async () => {
      await call("backup", "DELETE");
      await turnOffAutoBackup(userKey);
      return "The backup was deleted.";
    });

  return (
    <div className="flex min-h-[100dvh] flex-col bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800/90">
        <div className="mx-auto flex h-14 w-full max-w-lg items-center gap-3 px-3">
          <Link href="/chats" aria-label="Back to chats" className="flex size-9 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800">
            <ArrowLeft className="size-5" />
          </Link>
          <h1 className="text-sm font-semibold text-white">Chat backup</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg space-y-5 px-4 py-6">
        {isClient && !signedIn ? (
          <Link href="/login" className={cn(buttonVariants(), "bg-emerald-600 text-white hover:bg-emerald-500")}>
            Sign in to use backup
          </Link>
        ) : (
          <>
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 text-sm text-zinc-300">
              <Lock className="mt-0.5 size-5 shrink-0 text-emerald-400" />
              <p>
                Your chats with people are locked with your password before they leave this device. If you forget the password,
                nobody can open the backup. Photos and files can be restored for 30 days after they were sent. Daily backup runs while MsgMart is open.
              </p>
            </div>

            <p className="text-sm text-zinc-400" suppressHydrationWarning>
              {savedAt ? `Last backup: ${new Date(savedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}` : "No backup yet."}
            </p>

            <div className="space-y-2">
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={`Backup password (at least ${MIN_PASSWORD} characters)`} aria-label="Backup password" autoComplete="new-password" className="border-zinc-800 bg-zinc-900 text-white" />
              <Input type="password" value={repeat} onChange={(event) => setRepeat(event.target.value)} placeholder="Repeat it to make a backup" aria-label="Repeat backup password" autoComplete="new-password" className="border-zinc-800 bg-zinc-900 text-white" />
            </div>

            {auto ? (
              <p className="flex flex-wrap items-center gap-2 text-sm text-emerald-300">
                Daily backup is on.
                <Button type="button" variant="ghost" size="xs" onClick={stopAuto} disabled={busy} className="text-zinc-400">
                  Turn off
                </Button>
              </p>
            ) : (
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" checked={wantAuto} onChange={(event) => setWantAuto(event.target.checked)} className="size-4 accent-emerald-500" />
                Back up every day with this password
              </label>
            )}

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={backUp} disabled={busy || password.length < MIN_PASSWORD || password !== repeat || people.length === 0} className="bg-emerald-600 text-white hover:bg-emerald-500">
                <CloudUpload className="mr-1.5 size-4" /> Back up now
              </Button>
              <Button type="button" variant="outline" onClick={restore} disabled={busy || !savedAt || password.length < MIN_PASSWORD} className="border-zinc-700 bg-zinc-900 text-zinc-200">
                <History className="mr-1.5 size-4" /> Restore
              </Button>
              {savedAt && (
                <Button type="button" variant="ghost" onClick={remove} disabled={busy} className="text-rose-300">
                  <Trash2 className="mr-1.5 size-4" /> Delete backup
                </Button>
              )}
            </div>
            {note && <p className="text-sm text-zinc-300" role="status">{note}</p>}
          </>
        )}
      </main>
    </div>
  );
}
