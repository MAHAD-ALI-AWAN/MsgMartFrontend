"use client";

import { getCountry } from "@/lib/country";
import Link from "next/link";
import { useState } from "react";
import { Gift, Loader2, Search } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { digits, field, money, primary, SignInGate } from "@/components/ToolFields";
import { Button, buttonVariants } from "@/components/ui/button";
import { aiTool } from "@/lib/ai-tool";
import { cn } from "@/lib/utils";

const MAX_BUDGET = 10_000_000;

interface Idea {
  name: string;
  why: string;
  query: string;
}

export default function GiftPage() {
  const [who, setWho] = useState("");
  const [budget, setBudget] = useState("");
  const [likes, setLikes] = useState("");
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function suggest(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setIdeas([]);
    try {
      setIdeas((await aiTool<{ ideas: Idea[] }>("gift", { who: who.trim(), budget: Number(budget), likes: likes.trim() })).ideas);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell title="Gift Finder" subtitle="Ideas for someone, within your budget" icon={Gift}>
      <SignInGate icon={Gift} title="Sign in to get gift ideas">
        <Card icon={Gift} title="Who is it for?">
          <form onSubmit={suggest} className="space-y-2">
            <input value={who} onChange={(event) => setWho(event.target.value)} maxLength={60} placeholder="Ami, dost, 8 saal ka bhanja..." aria-label="Who it is for" className={field} />
            <input value={budget} onChange={(event) => setBudget(digits(event.target.value))} inputMode="numeric" placeholder={`Budget (${getCountry().currency})`} aria-label="Budget" className={field} />
            <input value={likes} onChange={(event) => setLikes(event.target.value)} maxLength={200} placeholder="What do they like? (optional)" aria-label="Likes" className={field} />
            {Number(budget) > MAX_BUDGET && <p role="alert" className="text-xs text-amber-300">The budget can be at most {money(MAX_BUDGET)}.</p>}
            <Button type="submit" disabled={busy || !who.trim() || Number(budget) < 100 || Number(budget) > MAX_BUDGET} className={primary}>
              {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              {busy ? "Thinking..." : "Suggest gifts"}
            </Button>
          </form>
        </Card>

        {error && <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

        {ideas.map((idea) => (
          <Card key={idea.query} title={idea.name} description={idea.why}>
            {/* The AI chat searches real stores for it. */}
            <Link href={`/chats?q=${encodeURIComponent(`${idea.query} under ${money(Number(budget))}`)}`} className={cn(buttonVariants({ variant: "outline" }), "h-9 w-full rounded-full border-shade-700 text-xs text-brand-300")}>
              <Search className="mr-1.5 size-3.5" /> Find in stores
            </Link>
          </Card>
        ))}
      </SignInGate>
    </PageShell>
  );
}
