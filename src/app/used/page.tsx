"use client";

import { getCountry } from "@/lib/country";
import Link from "next/link";
import { useState } from "react";
import { ClipboardCheck, Copy, ExternalLink, Loader2, MessageSquare, Scale, Share2, ShieldCheck, Smartphone } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { aiTool } from "@/lib/ai-tool";
import { useIsClient } from "@/lib/local-store";
import { useSession } from "@/lib/session";
import { bargainMessage, CHECKS, CONDITIONS, fairRange, validImei, type Condition, type Kind } from "@/lib/used-check";
import { cn } from "@/lib/utils";

const field = "h-11 w-full rounded-2xl border border-shade-700 bg-shade-950/60 px-3 text-sm text-white placeholder:text-shade-500";
const pill = (on: boolean) => cn("h-9 flex-1 rounded-full text-xs font-medium", on ? "bg-brand-600 text-white" : "bg-shade-800 text-shade-300 hover:bg-shade-700");
const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;

export default function UsedCheckPage() {
  const isClient = useIsClient();
  const signedIn = Boolean(useSession()?.accessToken);
  const [kind, setKind] = useState<Kind>("phone");
  const [done, setDone] = useState<string[]>([]);
  const [imei, setImei] = useState("");
  const [item, setItem] = useState("");
  const [asking, setAsking] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [condition, setCondition] = useState<Condition>("good");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");

  const checks = CHECKS[kind];
  const ticked = checks.filter((check) => done.includes(check)).length;
  const range = Number(newPrice) > 0 ? fairRange(Number(newPrice), condition) : null;
  const extra = range && Number(asking) > 0 ? Number(asking) - range.high : 0;
  const message = range ? bargainMessage(item.trim() || "item", range) : "";

  async function findNewPrice() {
    setBusy(true);
    setNote("");
    try {
      const report = await aiTool<{ newPrice?: { name: string; price: number } }>("shield", {
        text: `${item.trim()}${asking ? ` - ${getCountry().currency} ${asking}` : ""}`,
      });
      if (report.newPrice) {
        setNewPrice(String(report.newPrice.price));
        setNote(`Found new: ${report.newPrice.name}. Change the price if this is a different model.`);
      } else setNote("No new price found. Enter it yourself.");
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell title="Used Item Check" subtitle="Check a used phone or laptop before you buy it" icon={ClipboardCheck}>
      <div className="flex gap-2" role="group" aria-label="Item type">
        {(["phone", "laptop"] as const).map((value) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)} className={pill(kind === value)}>
            {value === "phone" ? "Phone" : "Laptop"}
          </button>
        ))}
      </div>

      {kind === "phone" && (
        <Card icon={Smartphone} title="PTA check" description="Dial *#06# on the phone to see its IMEI, then send it to PTA (8484). The reply says whether it is approved.">
          <input value={imei} onChange={(event) => setImei(event.target.value.replace(/\D/g, "").slice(0, 15))} inputMode="numeric" placeholder="15-digit IMEI" aria-label="IMEI" className={field} />
          {imei.length === 15 && !validImei(imei) && <p className="mt-2 text-xs text-rose-300">This IMEI is not valid. Check the digits.</p>}
          {validImei(imei) ? (
            <>
              <a href={`sms:8484?&body=${imei}`} className={cn(buttonVariants(), "mt-3 h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500")}>
                <MessageSquare className="mr-1.5 size-4" /> Send SMS to 8484
              </a>
              <a
                href="https://dirbs.pta.gov.pk"
                target="_blank"
                rel="noreferrer"
                onClick={(event) => {
                  event.preventDefault();
                  // The IMEI is copied so it can be pasted on PTA's page.
                  void navigator.clipboard?.writeText(imei).catch(() => {});
                  // PTA refuses to be framed, so it gets a small window beside the app.
                  const left = window.screenX + Math.max(0, window.outerWidth - 480);
                  window.open(event.currentTarget.href, "_blank", `popup,noopener,noreferrer,width=480,height=720,left=${left},top=${window.screenY}`);
                }}
                className={cn(buttonVariants({ variant: "outline" }), "mt-2 h-11 w-full rounded-full border-shade-700 text-shade-200")}
              >
                <ExternalLink className="mr-1.5 size-4" /> Check on PTA website
              </a>
              <p className="mt-2 text-xs text-shade-500">The website button copies the IMEI. Paste it there.</p>
            </>
          ) : (
            <p className="mt-2 text-xs text-shade-500">The check buttons appear once the IMEI is complete.</p>
          )}
        </Card>
      )}

      <Card icon={ClipboardCheck} title="Check it in your hand" description={`${ticked} of ${checks.length} checked`}>
        <ul className="space-y-2">
          {checks.map((check) => (
            <li key={check}>
              <label className="flex cursor-pointer items-start gap-3 text-sm text-shade-200">
                <input type="checkbox" checked={done.includes(check)} onChange={() => setDone((list) => (list.includes(check) ? list.filter((other) => other !== check) : [...list, check]))} className="mt-0.5 size-4 accent-brand-500" />
                <span className={cn(done.includes(check) && "text-shade-500 line-through")}>{check}</span>
              </label>
            </li>
          ))}
        </ul>
      </Card>

      <Card icon={Scale} title="Fair price" description="A rough estimate from the price of a new one and the condition. It is not a market valuation.">
        <div className="space-y-2">
          <input value={item} onChange={(event) => setItem(event.target.value)} maxLength={120} placeholder={kind === "phone" ? "iPhone 12 128GB" : "HP EliteBook 840 G6"} aria-label="Model" className={field} />
          <input value={asking} onChange={(event) => setAsking(event.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" placeholder={`Seller asks (${getCountry().currency})`} aria-label="Asking price" className={field} />
          <input value={newPrice} onChange={(event) => setNewPrice(event.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" placeholder={`Price of a new one (${getCountry().currency})`} aria-label="New price" className={field} />
          {isClient && signedIn ? (
            <Button type="button" variant="ghost" onClick={findNewPrice} disabled={busy || !item.trim()} className="h-9 w-full rounded-full text-xs text-brand-300">
              {busy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {busy ? "Searching..." : "Find the new price for me"}
            </Button>
          ) : (
            <p className="text-xs text-shade-500"><Link href="/login" className="text-brand-300 hover:underline">Sign in</Link> to search the new price.</p>
          )}
          {note && <p role="status" className="text-xs text-shade-400">{note}</p>}
          <div className="flex gap-2" role="group" aria-label="Condition">
            {CONDITIONS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={condition === id} onClick={() => setCondition(id)} className={pill(condition === id)}>{label}</button>
            ))}
          </div>
        </div>

        {range && (
          <div className="mt-4 space-y-3">
            <div className={cn("rounded-2xl border p-4", extra > 0 ? "border-amber-500/40 bg-amber-500/10" : "border-emerald-500/40 bg-emerald-500/10")}>
              <p className="text-xs text-shade-300">Fair used price</p>
              <p className="text-lg font-semibold text-white">{money(range.low)} – {range.high.toLocaleString("en-US")}</p>
              {Number(asking) > 0 && (
                <p className={cn("mt-1 text-sm", extra > 0 ? "text-amber-200" : "text-emerald-200")}>
                  {extra > 0 ? `Seller asks ${money(extra)} more than that.` : Number(asking) < range.low * 0.7 ? "Far below fair price. Check for a scam." : "The asking price is fair."}
                </p>
              )}
            </div>
            <p className="rounded-2xl bg-shade-950/60 p-3 text-sm text-shade-200">{message}</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(message).then(() => setCopied(message), () => setCopied(""))} className="h-10 flex-1 rounded-full border-shade-700 text-xs">
                <Copy className="mr-1.5 size-3.5" /> {copied === message ? "Copied" : "Copy message"}
              </Button>
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={cn(buttonVariants(), "h-10 flex-1 rounded-full bg-brand-600 text-xs text-white hover:bg-brand-500")}>
                <Share2 className="mr-1.5 size-3.5" /> WhatsApp
              </a>
            </div>
          </div>
        )}
      </Card>

      <Link href="/shield" className="flex items-center justify-center gap-2 text-sm text-brand-300 hover:underline">
        <ShieldCheck className="size-4" /> Check the seller&rsquo;s ad for scam signs
      </Link>
    </PageShell>
  );
}
