"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, RefreshCw } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { checkForUpdate, type UpdateCheck } from "@/lib/app-update";
import { AppTools, hasAppTools } from "@/lib/app-tools";

export default function UpdatePage() {
  const [check, setCheck] = useState<UpdateCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState("");
  const native = typeof window !== "undefined" && hasAppTools();

  const fetchCheck = () => {
    void checkForUpdate().then((found) => {
      setCheck(found);
      setLoading(false);
    });
  };
  const look = () => {
    setLoading(true);
    setError("");
    fetchCheck();
  };
  useEffect(fetchCheck, []);

  async function update() {
    if (!check) return;
    setError("");
    setPercent(0);
    const listener = await AppTools.addListener("updateProgress", (progress) => setPercent(progress.percent));
    try {
      await AppTools.installUpdate({ url: check.latest.url, sha256: check.latest.sha256 });
    } catch (problem) {
      setError((problem as Error).message || "The update could not be installed.");
    } finally {
      await listener.remove();
      setPercent(null);
    }
  }

  return (
    <PageShell title="App update" subtitle="Get the newest MsgMart">
      {!native ? (
        <Card icon={Download} title="Updates are for the Android app" description="Open this page inside the MsgMart app, or download the newest version from msgmart.online." />
      ) : loading ? (
        <p className="flex items-center gap-2 text-sm text-shade-300"><Loader2 className="size-4 animate-spin" /> Looking for a newer version…</p>
      ) : !check ? (
        <Card icon={RefreshCw} title="Could not check" description="Check your internet connection and try again.">
          <Button type="button" onClick={look} className="h-10 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">Try again</Button>
        </Card>
      ) : check.newer ? (
        <Card icon={Download} title={`MsgMart ${check.latest.versionName} is ready`} description={`You have ${check.current.name}.${check.latest.size ? ` Download size: ${check.latest.size}.` : ""}`}>
          <div className="space-y-3">
            {check.latest.notes && check.latest.notes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-shade-300">
                {check.latest.notes.map((note) => <li key={note}>{note}</li>)}
              </ul>
            )}
            {percent !== null && (
              <div>
                <div className="h-2 overflow-hidden rounded-full bg-shade-800"><div className="h-full bg-brand-500 transition-all" style={{ width: `${percent}%` }} /></div>
                <p className="mt-1 text-xs text-shade-400">{percent < 100 ? `Downloading… ${percent}%` : "Opening the installer…"}</p>
              </div>
            )}
            <Button type="button" disabled={percent !== null} onClick={() => void update()} className="h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
              {percent !== null ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Update now
            </Button>
            {error && <p className="rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-200">{error}</p>}
            <p className="text-[11px] text-shade-500">Your chats and sign-in stay. Android asks you to confirm the install; the first time it also asks to allow installs from MsgMart.</p>
          </div>
        </Card>
      ) : (
        <Card icon={CheckCircle2} title="You have the newest version" description={`MsgMart ${check.current.name} is up to date.`}>
          <Button type="button" variant="outline" onClick={look} className="h-10 w-full rounded-full"><RefreshCw className="size-4" /> Check again</Button>
        </Card>
      )}
    </PageShell>
  );
}
