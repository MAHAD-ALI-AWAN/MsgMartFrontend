"use client";

// "Write with AI": a few words or the product's photo, and the AI fills in the listing.
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { field } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { toSearchImage } from "@/lib/photo";
import { sellerApi } from "@/lib/seller";
import { money } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Message } from "./ui";

export interface Written {
  name: string;
  brand: string;
  categoryId: string;
  emoji: string;
  description: string;
  specs: string[];
  price: number;
}

/** photo is the product photo picked in the form, if any; the AI looks at it too. */
export function AiWriter({ photo, onWritten }: { photo: Blob | null; onWritten: (written: Written) => void }) {
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [price, setPrice] = useState(0);

  async function write() {
    setBusy(true);
    setError("");
    setPrice(0);
    try {
      const image = photo ? await toSearchImage(photo) : undefined;
      const written = await sellerApi<Written>("ai/product", { details: details.trim().slice(0, 500), ...(image ? { image } : {}) });
      onWritten(written);
      setPrice(written.price);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-brand-500/30 bg-brand-500/10 p-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-white"><Sparkles className="size-4 text-brand-300" />Write with AI</p>
      <p className="text-xs text-shade-300">Add the photo above and/or a few words (e.g. “redmi 13c 4/128 black, box pack”). The AI fills in the name, brand, category, description and features. Check them before you save.</p>
      <textarea aria-label="A few words about the product" className={cn(field, "h-16 py-2")} maxLength={500} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="A few words about the product" />
      <Button type="button" className="rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={busy || (!details.trim() && !photo)} onClick={() => void write()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {busy ? "Writing…" : "Fill it in"}
      </Button>
      {price > 0 && <p className="text-xs text-brand-100">The AI thinks a fair price is about {money(price)}. The price field was filled only if it was empty.</p>}
      <Message error={error} />
    </div>
  );
}
