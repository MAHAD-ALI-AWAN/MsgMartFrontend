"use client";

import { getCountry } from "@/lib/country";
import { useState } from "react";
import { Copy, ImagePlus, Loader2, Share2, Sparkles, Tag } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { digits, field, money, primary, SignInGate } from "@/components/ToolFields";
import { Button, buttonVariants } from "@/components/ui/button";
import { aiTool } from "@/lib/ai-tool";
import { toSearchImage } from "@/lib/photo";
import { CONDITIONS, fairRange, type Condition } from "@/lib/used-check";
import { cn } from "@/lib/utils";

interface Ad {
  title: string;
  description: string;
  newPrice?: { name: string; price: number };
}

export default function SellPage() {
  const [details, setDetails] = useState("");
  const [image, setImage] = useState("");
  const [condition, setCondition] = useState<Condition>("good");
  const [ad, setAd] = useState<Ad | null>(null);
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const range = ad?.newPrice ? fairRange(ad.newPrice.price, condition) : null;
  const full = ad ? [ad.title, ad.description, price && `Price: ${money(Number(price))}`].filter(Boolean).join("\n\n") : "";

  async function write() {
    setBusy(true);
    setError("");
    setAd(null);
    try {
      const label = CONDITIONS.find((item) => item.id === condition)!.label;
      const result = await aiTool<Ad>("sell", { details: `${details.trim()}\nCondition: ${label}`.slice(0, 1000), image: image || undefined });
      setAd(result);
      setPrice(result.newPrice ? String(fairRange(result.newPrice.price, condition).high) : "");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell title="Sell My Item" subtitle="A photo and a few words become a ready ad" icon={Tag}>
      <SignInGate icon={Tag} title="Sign in to write an ad">
        <Card icon={Tag} title="What are you selling?" description="The photo and words are sent to the AI service to write the ad.">
          <textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={900} rows={4} placeholder="HP EliteBook 840 G6, i5, 8GB, 256GB, 2 saal use, charger saath" aria-label="Item details" className={cn(field, "h-auto py-3")} />
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-brand-300">
            <ImagePlus className="size-4" /> {image ? "Change photo" : "Add photo"}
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && <img src={image} alt="Chosen item" className="mt-2 max-h-40 rounded-xl" />}
          <div className="mt-3 flex gap-2" role="group" aria-label="Condition">
            {CONDITIONS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={condition === id} onClick={() => setCondition(id)} className={cn("h-9 flex-1 rounded-full text-xs font-medium", condition === id ? "bg-brand-600 text-white" : "bg-shade-800 text-shade-300")}>{label}</button>
            ))}
          </div>
          <Button type="button" onClick={write} disabled={busy || (!details.trim() && !image)} className={cn(primary, "mt-4")}>
            {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Sparkles className="mr-1.5 size-4" />}
            {busy ? "Writing..." : "Write my ad"}
          </Button>
        </Card>

        {error && <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

        {ad && (
          <Card title="Your ad" description="Check every line before you post it.">
            <input value={ad.title} onChange={(event) => setAd({ ...ad, title: event.target.value })} aria-label="Title" className={field} />
            <textarea value={ad.description} onChange={(event) => setAd({ ...ad, description: event.target.value })} rows={6} aria-label="Description" className={cn(field, "mt-2 h-auto py-3")} />
            <input value={price} onChange={(event) => setPrice(digits(event.target.value))} inputMode="numeric" placeholder={`Your price (${getCountry().currency})`} aria-label="Your price" className={cn(field, "mt-2")} />
            <p className="mt-2 text-xs text-shade-400">
              {range && ad.newPrice
                ? `Rough used price: ${money(range.low)} – ${range.high.toLocaleString("en-US")} (new from ${money(ad.newPrice.price)}: ${ad.newPrice.name})`
                : "No new price was found, so set the price yourself."}
            </p>
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigator.clipboard?.writeText(full).then(() => setCopied(full), () => setError("Could not copy."))} className="h-10 flex-1 rounded-full border-shade-700 text-xs">
                <Copy className="mr-1.5 size-3.5" /> {copied === full ? "Copied" : "Copy for OLX"}
              </Button>
              <a href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noreferrer" className={cn(buttonVariants(), "h-10 flex-1 rounded-full bg-brand-600 text-xs text-white hover:bg-brand-500")}>
                <Share2 className="mr-1.5 size-3.5" /> WhatsApp
              </a>
            </div>
          </Card>
        )}
      </SignInGate>
    </PageShell>
  );
}
