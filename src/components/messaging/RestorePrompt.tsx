"use client";

// A browser that is new to an account with a backup asks for its password.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { History, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ChatThreadItem } from "@/data/chats";
import { adoptBackup, backupSavedAt, readAutoBackup } from "@/lib/e2ee/auto-backup";
import { mergeThreads } from "@/lib/e2ee/merge";
import { useSession } from "@/lib/session";

const MIN_PASSWORD = 8;
// "Not now" lasts until the tab is closed.
const skippedKey = (userKey: string) => `msgmart:restore-skipped:${userKey}`;

export function RestorePrompt({ userKey, setThreads }: { userKey: string; setThreads: (update: (prev: ChatThreadItem[]) => ChatThreadItem[]) => void }) {
  const signedIn = Boolean(useSession()?.accessToken);
  const pathname = usePathname();
  const [foundFor, setFoundFor] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!signedIn || sessionStorage.getItem(skippedKey(userKey))) return;
    let active = true;
    void Promise.all([backupSavedAt(), readAutoBackup(userKey)])
      .then(([savedAt, auto]) => active && setFoundFor(savedAt && !auto ? userKey : ""))
      // The Chat backup page still offers it if this check fails.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [signedIn, userKey]);

  // The Chat backup page has its own restore form.
  const open = signedIn && foundFor === userKey && !pathname.startsWith("/backup");

  function skip() {
    sessionStorage.setItem(skippedKey(userKey), "1");
    setFoundFor("");
  }

  async function restore() {
    setBusy(true);
    setError("");
    try {
      const data = await adoptBackup(userKey, password);
      setThreads((prev) => mergeThreads(prev, data.threads));
      setPassword("");
      setFoundFor("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && skip()}>
      <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
        <DialogHeader>
          <DialogTitle className="text-base text-white">Bring back your data?</DialogTitle>
          <DialogDescription className="text-sm text-shade-400">A backup was found: your chats, saved addresses, shop chats, settings and profile. Enter its password to restore them here.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && password.length >= MIN_PASSWORD) void restore();
          }}
        >
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Backup password" aria-label="Backup password" autoComplete="current-password" className="h-11 border-shade-700 bg-shade-900 text-white placeholder:text-shade-500" />
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="outline" onClick={skip} disabled={busy} className="border-shade-700 bg-shade-900 text-shade-200">
              Not now
            </Button>
            <Button type="submit" disabled={busy || password.length < MIN_PASSWORD} className="bg-brand-600 text-white hover:bg-brand-500">
              {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <History className="mr-1.5 size-4" />}
              Restore
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
