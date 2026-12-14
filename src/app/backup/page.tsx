"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, CalendarClock, CheckCircle2, Cloud, CloudUpload, Eye, EyeOff, History, KeyRound, Loader2, LockKeyhole, MessagesSquare, Trash2 } from "lucide-react";
import { Card, EmptyState, PageShell } from "@/components/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useThreadsStore } from "@/hooks/use-user-data";
import { adoptBackup, backUpNow, backupCall, backupSavedAt, EVERY_MS, forgetBackupKey, readAutoBackup, restoreWithSavedKey, setBackupEvery, setUpBackup, type AutoBackup, type Backup, type Every } from "@/lib/e2ee/auto-backup";
import { isKept, mergeThreads } from "@/lib/e2ee/merge";
import { useIsClient } from "@/lib/local-store";
import { useSession, userKeyOf } from "@/lib/session";
import { cn } from "@/lib/utils";

const MIN_PASSWORD = 8;
const SCHEDULES: [Every, string][] = [["hourly", "Hourly"], ["daily", "Daily"], ["weekly", "Weekly"], ["off", "Off"]];
const when = (time: string | number) => new Date(time).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export default function BackupPage() {
  const isClient = useIsClient();
  const session = useSession();
  const { threads, setThreads } = useThreadsStore();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  // undefined until the account and this device have both answered, so that
  // an existing backup is never overwritten by mistake.
  const [status, setStatus] = useState<{ savedAt: string | null; auto?: AutoBackup }>();
  const [unreachable, setUnreachable] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const signedIn = Boolean(session?.accessToken);
  const kept = threads.filter(isKept);
  const userKey = userKeyOf(session);
  const [newPassword, setNewPassword] = useState(false);
  const [restorePassword, setRestorePassword] = useState("");
  const [show, setShow] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const load = () =>
      Promise.all([backupSavedAt(), readAutoBackup(userKey)])
        .then(([savedAt, auto]) => {
          if (!active) return;
          setStatus({ savedAt, auto });
          setUnreachable(false);
        })
        .catch(() => active && setUnreachable(true));
    void load();
    // Shows a scheduled backup that ran while this page was open.
    const timer = setInterval(load, 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [signedIn, userKey, version]);

  async function run(working: string, task: () => Promise<string>) {
    setBusy(true);
    setFailed(false);
    setNote(working);
    try {
      setNote(await task());
      setPassword("");
      setRepeat("");
      setRestorePassword("");
      setNewPassword(false);
    } catch (error) {
      setFailed(true);
      setNote(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
      // A failure can change things too, such as a password changed elsewhere.
      setVersion((value) => value + 1);
    }
  }

  const chats = (count: number) => `${count} ${count === 1 ? "chat" : "chats"}`;

  // Encrypted here; the password never leaves this device.
  const setUp = () =>
    run("Encrypting your chats...", async () => `Automatic backup is on. Saved ${chats(await setUpBackup(userKey, password, threads))}.`);

  const backUp = () => run("Backing up...", async () => `Backed up ${chats(await backUpNow(userKey, threads))}.`);

  const bringBack = (data: Backup) => {
    setThreads((prev) => mergeThreads(prev, data.threads));
    const more = data.restored?.length ? ` Also brought back ${data.restored.join(" and ")}.` : "";
    return `Restored ${chats(data.threads.length)}.${more}`;
  };

  const restore = () => run("Opening your backup...", async () => bringBack(await restoreWithSavedKey(userKey)));

  const adopt = () =>
    run("Opening your backup...", async () => `${bringBack(await adoptBackup(userKey, restorePassword))} Automatic backup is on.`);

  const schedule = (every: Every) =>
    run("Saving...", async () => {
      await setBackupEvery(userKey, every);
      return every === "off" ? "Automatic backup is off." : `Your chats will be backed up ${every}.`;
    });

  const remove = () =>
    run("Deleting...", async () => {
      await backupCall("backup", "DELETE");
      await forgetBackupKey(userKey);
      return "The backup was deleted.";
    });

  const savedAt = status?.savedAt ?? null;
  const auto = status?.auto;
  // A backup made on another device: its password is asked for once.
  const found = Boolean(status && savedAt && !auto && !newPassword);
  const choosing = Boolean(status && !found && (!auto || newPassword));
  const next =
    !auto || auto.every === "off"
      ? "Automatic backup off"
      : !auto.lastAt || !savedAt
        ? "Next backup in a few minutes"
        : `Next backup ${when(auto.lastAt + EVERY_MS[auto.every])}`;
  const tooShort = password.length > 0 && password.length < MIN_PASSWORD;
  const mismatch = repeat.length > 0 && password !== repeat;
  const canSetUp = !busy && password.length >= MIN_PASSWORD && password === repeat;
  const passwordField = "h-11 border-shade-700 bg-shade-950/60 pr-10 text-white placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0";
  const eye = (
    <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? "Hide passwords" : "Show passwords"} className="absolute top-1/2 right-2.5 -translate-y-1/2 text-shade-400 hover:text-white">
      {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );

  return (
    <PageShell title="Chat backup" subtitle="Chats, saved addresses, settings and a record of your account, locked with a password only you know" icon={Cloud}>
      {isClient && !signedIn ? (
        <EmptyState icon={Cloud} title="Sign in to back up" text="Your chats, saved addresses, shop chats, settings, name and orders are backed up to your account, locked with your password.">
          <Link href="/login" className={cn(buttonVariants(), "mt-5 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500")}>
            Sign in
          </Link>
        </EmptyState>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-3xl border border-brand-500/25 bg-gradient-to-br from-brand-600/30 via-shade-900 to-shade-950 p-6">
            <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-brand-500/20 blur-3xl" />
            <div className="relative flex items-center gap-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500/20 text-brand-200 ring-1 ring-brand-400/30">
                {savedAt ? <CheckCircle2 className="size-7" /> : <CloudUpload className="size-7" />}
              </span>
              <div className="min-w-0" suppressHydrationWarning>
                <p className="text-xs font-medium tracking-wide text-brand-200/80 uppercase">Last backup</p>
                <p className="text-lg font-semibold text-white">{savedAt ? when(savedAt) : status ? "No backup yet" : "Checking..."}</p>
              </div>
            </div>
            <div className="relative mt-5 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-shade-950/60 px-3 py-1.5 text-shade-200">
                <MessagesSquare className="size-3.5 text-brand-300" />
                {kept.length} {kept.length === 1 ? "chat" : "chats"} on this device
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-shade-950/60 px-3 py-1.5 text-shade-200">
                <CalendarClock className="size-3.5 text-brand-300" />
                {next}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-shade-950/60 px-3 py-1.5 text-shade-200">
                <LockKeyhole className="size-3.5 text-brand-300" />
                End-to-end encrypted
              </span>
            </div>
          </section>

          {unreachable && !status && (
            <p role="alert" className="flex items-center gap-2 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              <AlertCircle className="size-4 shrink-0" /> The backup service is unavailable. Trying again every minute.
            </p>
          )}

          {found && (
            <Card icon={History} title="Backup found" description="Enter its password once. Your chats, saved addresses, shop chats, settings and profile come back, and automatic backup turns on.">
              <form
                className="flex flex-col gap-2.5 sm:flex-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!busy && restorePassword.length >= MIN_PASSWORD) void adopt();
                }}
              >
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-shade-500" />
                  <Input type={show ? "text" : "password"} value={restorePassword} onChange={(event) => setRestorePassword(event.target.value)} placeholder="Backup password" aria-label="Backup password" autoComplete="current-password" className={cn(passwordField, "pl-9")} />
                  {eye}
                </div>
                <Button type="submit" disabled={busy || restorePassword.length < MIN_PASSWORD} className="h-11 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500">
                  <History className="mr-1.5 size-4" /> Restore
                </Button>
              </form>
              <button type="button" onClick={() => setNewPassword(true)} className="mt-3 text-xs text-brand-300 hover:underline">
                Forgot the password? Start a new backup
              </button>
            </Card>
          )}

          {choosing && (
            <Card
              icon={KeyRound}
              title={savedAt ? "New backup password" : "Turn on automatic backup"}
              description={`Set a password of at least ${MIN_PASSWORD} characters once; after that backups happen by themselves. Nobody can open the backup without it.${savedAt ? " This replaces your old backup." : ""}`}
            >
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canSetUp) void setUp();
                }}
              >
                <div className="space-y-2.5">
                  <div className="relative">
                    <Input type={show ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Backup password" aria-label="Backup password" autoComplete="new-password" className={passwordField} />
                    {eye}
                  </div>
                  <Input type={show ? "text" : "password"} value={repeat} onChange={(event) => setRepeat(event.target.value)} placeholder="Repeat password" aria-label="Repeat backup password" autoComplete="new-password" className={passwordField} />
                  {(tooShort || mismatch) && (
                    <p className="text-xs text-amber-300">{tooShort ? `Use at least ${MIN_PASSWORD} characters.` : "The two passwords are not the same."}</p>
                  )}
                </div>
                <Button type="submit" disabled={!canSetUp} className="mt-4 h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
                  {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <CloudUpload className="mr-1.5 size-4" />}
                  {savedAt ? "Replace backup" : "Turn on"}
                </Button>
              </form>
              {newPassword && (
                <button type="button" onClick={() => setNewPassword(false)} className="mt-3 text-xs text-brand-300 hover:underline">
                  Cancel
                </button>
              )}
            </Card>
          )}

          {auto && !newPassword && (
            <Card icon={CalendarClock} title="Automatic backup" description="Runs by itself while MsgMart is open. No password needed again on this device.">
              <div role="radiogroup" aria-label="How often to back up" className="grid grid-cols-4 gap-1 rounded-full bg-shade-950/60 p-1">
                {SCHEDULES.map(([every, label]) => (
                  <button
                    key={every}
                    type="button"
                    role="radio"
                    aria-checked={auto.every === every}
                    disabled={busy}
                    onClick={() => schedule(every)}
                    className={cn("h-9 rounded-full text-sm transition-colors", auto.every === every ? "bg-brand-600 text-white" : "text-shade-300 hover:bg-shade-800")}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Button type="button" onClick={backUp} disabled={busy || kept.length === 0} className="h-11 flex-1 rounded-full bg-brand-600 text-white hover:bg-brand-500">
                  <CloudUpload className="mr-1.5 size-4" /> Back up now
                </Button>
                {savedAt && (
                  <Button type="button" variant="outline" onClick={restore} disabled={busy} className="h-11 flex-1 rounded-full border-brand-500/40 bg-transparent text-brand-200 hover:bg-brand-500/10">
                    <History className="mr-1.5 size-4" /> Restore everything
                  </Button>
                )}
              </div>
              <button type="button" onClick={() => setNewPassword(true)} className="mt-3 text-xs text-brand-300 hover:underline">
                Change password
              </button>
            </Card>
          )}

          {note && (
            <p role="status" className={cn("flex items-center gap-2 rounded-2xl px-4 py-3 text-sm", failed ? "bg-rose-500/10 text-rose-200" : "bg-brand-500/10 text-brand-100")}>
              {busy ? <Loader2 className="size-4 shrink-0 animate-spin" /> : failed ? <AlertCircle className="size-4 shrink-0" /> : <CheckCircle2 className="size-4 shrink-0" />}
              {note}
            </p>
          )}

          {savedAt && (
            <Card icon={Trash2} tone="danger" title="Delete backup" description="Removes the backup from your account and turns off automatic backup. Chats on this device stay.">
              <Button type="button" variant="outline" onClick={() => setConfirmDelete(true)} disabled={busy} className="rounded-full border-rose-500/40 bg-transparent text-rose-300 hover:bg-rose-500/10">
                Delete backup
              </Button>
            </Card>
          )}

          <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
              <DialogHeader>
                <DialogTitle className="text-base text-white">Delete your backup?</DialogTitle>
                <DialogDescription className="text-sm text-shade-400">It cannot be brought back. Chats on this device are not touched.</DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)} className="border-shade-700 bg-shade-900 text-shade-200">
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    remove();
                  }}
                  className="bg-rose-600 text-white hover:bg-rose-500"
                >
                  Delete
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </PageShell>
  );
}
