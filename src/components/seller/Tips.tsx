"use client";

// The AI's advice on the shop's prices and stock.
import { useState } from "react";
import { Lightbulb, Loader2, Sparkles } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { sellerApi } from "@/lib/seller";
import { Message } from "./ui";

export function Tips() {
  const [tips, setTips] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask() {
    setBusy(true);
    setError("");
    try {
      setTips((await sellerApi<{ tips: string[] }>("ai/tips", {})).tips);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card icon={Lightbulb} title="AI price and stock tips" description="The AI compares your prices with similar products in MsgMart Store, looks at your stock and sales, and at what buyers asked for.">
      <Message error={error} />
      {tips && (
        <ul className="mb-3 list-disc space-y-1.5 pl-5 text-sm text-shade-100">
          {tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
      )}
      <Button className="rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={busy} onClick={() => void ask()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {tips ? "Ask again" : "Get tips"}
      </Button>
      {tips && <p className="mt-2 text-xs text-shade-500">Tips are suggestions: check them before changing a price.</p>}
    </Card>
  );
}
