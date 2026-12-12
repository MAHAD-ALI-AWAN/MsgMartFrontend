"use client";

import { getCountry } from "@/lib/country";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ImagePlus, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, EmptyState, PageShell } from "@/components/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { aiTool } from "@/lib/ai-tool";
import { useIsClient } from "@/lib/local-store";
import { toSearchImage } from "@/lib/photo";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

interface Report {
  verdict: "low" | "careful" | "danger";
  warnings: string[];
  checklist: string[];
  askingPrice: number;
  newPrice?: { name: string; price: number; sourceUrl?: string };
}

// Never "safe": no check can promise that.
const VERDICTS = {
  low: { title: "No clear warning signs", icon: ShieldCheck, tone: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" },
  careful: { title: "Be careful", icon: AlertTriangle, tone: "border-amber-500/40 bg-amber-500/10 text-amber-200" },
  danger: { title: "Likely a scam", icon: ShieldAlert, tone: "border-rose-500/40 bg-rose-500/10 text-rose-200" },
};

export default function ShieldPage() {
  const isClient = useIsClient();
  const signedIn = Boolean(useSession()?.accessToken);
  const [text, setText] = useState("");
  const [image, setImage] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // A product card can open this page with the ad filled in.
  useEffect(() => {
    const ad = new URLSearchParams(window.location.search).get("ad");
    // Read after mounting: the server does not know the address.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ad) setText(ad.slice(0, 3000));
  }, []);

  async function check() {
    setBusy(true);
    setError("");
    setReport(null);
    try {
      setReport(await aiTool<Report>("shield", { text, image: image || undefined }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const verdict = report && VERDICTS[report.verdict];

  return (
    <PageShell title="Scam Shield" subtitle="Check a used-item deal before you pay" icon={ShieldCheck}>
      {isClient && !signedIn ? (
        <EmptyState icon={ShieldCheck} title="Sign in to check a deal" text="Scam Shield uses your MsgMart account.">
          <Link href="/login" className={cn(buttonVariants(), "mt-5 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500")}>Sign in</Link>
        </EmptyState>
      ) : (
        <>
          <Card icon={ShieldCheck} title="What did the seller say?" description="Paste the ad or your chat with the seller, or add a screenshot. It is sent to the AI service for this check. OLX links cannot be opened, so paste the words.">
            <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={3000} rows={6} placeholder="iPhone 12, 35k. Pehle advance bhej dein..." aria-label="Ad or chat text" className="w-full rounded-2xl border border-shade-700 bg-shade-950/60 p-3 text-sm text-white placeholder:text-shade-500" />
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-brand-300">
              <ImagePlus className="size-4" /> {image ? "Change screenshot" : "Add screenshot"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) toSearchImage(file).then(setImage, () => setError("That picture could not be read."));
                }}
              />
            </label>
            {image && (
              <div className="mt-2 flex items-end gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="Chosen screenshot" className="max-h-40 rounded-xl" />
                <button type="button" onClick={() => setImage("")} className="text-xs text-shade-400 hover:text-white">Remove</button>
              </div>
            )}
            <Button type="button" onClick={check} disabled={busy || (!text.trim() && !image)} className="mt-4 h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
              {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <ShieldCheck className="mr-1.5 size-4" />}
              {busy ? "Checking..." : "Check this deal"}
            </Button>
          </Card>

          <Link href="/used" className="block text-center text-sm text-brand-300 hover:underline">Buying a used phone or laptop? Check it step by step</Link>

          {error && <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

          {report && verdict && (
            <>
              <section role="status" className={cn("rounded-3xl border p-5", verdict.tone)}>
                <p className="flex items-center gap-2 text-lg font-semibold">
                  <verdict.icon className="size-6" /> {verdict.title}
                </p>
                {report.warnings.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                    {report.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                  </ul>
                )}
              </section>
              {report.newPrice && (
                <Card title="New one, for comparison" description={report.newPrice.name}>
                  <p className="text-sm text-white">
                    From {getCountry().currency} {report.newPrice.price.toLocaleString()}
                    {report.askingPrice > 0 && ` · seller asks ${getCountry().currency} ${report.askingPrice.toLocaleString()}`}
                  </p>
                  {report.newPrice.sourceUrl?.startsWith("https://") && (
                    <a href={report.newPrice.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-brand-300 hover:underline">Open store page</a>
                  )}
                </Card>
              )}
              <Card icon={CheckCircle2} title="Before you pay">
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-shade-200">
                  {report.checklist.map((step) => <li key={step}>{step}</li>)}
                </ul>
              </Card>
            </>
          )}
        </>
      )}
    </PageShell>
  );
}
