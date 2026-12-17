"use client";

import { getCountry } from "@/lib/country";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Wallet, Plus, X } from "lucide-react";
import { Card, EmptyState, PageShell } from "@/components/PageShell";
import { digits, field, money, primary } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { useSyncedList } from "@/hooks/use-synced-list";
import { useIsClient } from "@/lib/local-store";
import { addMonths, isoDate, savingPlan } from "@/lib/money-plans";
import { GoalCard, MAX_MONEY, type Goal } from "./GoalCard";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

const NO_GOALS: Goal[] = [];
// The most the account keeps.
const MAX_GOALS = 50;

export default function GoalsPage() {
  return (
    <Suspense>
      <GoalsContent />
    </Suspense>
  );
}

function GoalsContent() {
  const isClient = useIsClient();
  const { items: goals, setItems: setGoals, state, error, retry } = useSyncedList<Goal>("goals", NO_GOALS);
  // A product card opens this page with the product filled in.
  const query = useSearchParams();
  const [typedName, setName] = useState<string | null>(null);
  const [typedPrice, setPrice] = useState<string | null>(null);
  const [until, setUntil] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<boolean | null>(null);
  const name = typedName ?? query.get("name")?.slice(0, 120) ?? "";
  const price = typedPrice ?? digits(query.get("price") ?? "");
  const link = url ?? query.get("url") ?? "";

  const change = (id: string, patch: Partial<Goal>) => setGoals((list) => list.map((goal) => (goal.id === id ? { ...goal, ...patch } : goal)));

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (goals.length >= MAX_GOALS) return;
    const goal: Goal = { id: `goal-${Date.now()}`, name: name.trim(), price: Number(price), saved: 0, until, url: link.startsWith("https://") && link.length <= 1000 ? link : undefined, startPrice: Number(price), createdAt: Date.now() };
    setGoals((list) => [goal, ...list]);
    setName("");
    setPrice("");
    setUntil("");
    setUrl("");
    setOpen(false);
    window.history.replaceState(null, "", "/goals");
  }

  async function checkPrice(goal: Goal) {
    setNote("Checking...");
    try {
      const response = await apiFetch("/api/ai/price-check", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
        body: JSON.stringify({ urls: [goal.url] }),
      });
      const data = (await response.json().catch(() => ({}))) as { prices?: Array<{ price: number }> };
      const found = response.ok ? data.prices?.[0]?.price : undefined;
      if (found) change(goal.id, { price: Math.min(MAX_MONEY, Math.max(1, Math.round(found))) });
      setNote(found ? `${goal.name}: ${money(found)} today.` : response.status === 401 ? "Sign in to check prices." : "The price could not be read.");
    } catch {
      setNote("The price could not be read.");
    }
  }

  const list = isClient ? goals : NO_GOALS;
  const totals = list.reduce(
    (sum, goal) => {
      const plan = savingPlan(goal.price, goal.saved, goal.until);
      return { saved: sum.saved + Math.min(goal.saved, goal.price), target: sum.target + goal.price, monthly: sum.monthly + plan.monthly };
    },
    { saved: 0, target: 0, monthly: 0 }
  );
  const percent = totals.target ? Math.floor((totals.saved / totals.target) * 100) : 0;
  // Open by default when there is nothing yet, or a product was sent here.
  const showForm = open ?? (isClient && (!goals.length || Boolean(query.get("name"))));
  // A date some months from today, for the quick choices.
  const monthsAhead = (count: number) => isoDate(addMonths(new Date(), count));

  return (
    <PageShell title="Savings Goals" subtitle="Save up for what you want to buy" icon={Wallet}>
      {list.length > 0 && (
        <section aria-label="Overview" className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-5 text-white shadow-lg">
          <p className="text-xs text-brand-100/80">Total saved</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{money(totals.saved)}</p>
          <p className="text-xs text-brand-100/80">of {money(totals.target)} · {list.length} {list.length === 1 ? "goal" : "goals"}</p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/25">
            <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${percent}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-brand-100/90">
            <span>{percent}% complete</span>
            <span>{money(totals.monthly)} needed per month</span>
          </div>
        </section>
      )}

      {showForm ? (
        <Card icon={Wallet} title="New goal" description={state === "local" ? "Sign in to keep goals on your account." : "Saved to your account."}>
          <form onSubmit={add} className="space-y-3">
            <label className="block text-xs text-shade-400">
              What do you want to buy?
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. iPhone 13" className={`${field} mt-1`} />
            </label>
            <label className="block text-xs text-shade-400">
              Price ({getCountry().currency})
              <input value={price} onChange={(event) => setPrice(digits(event.target.value))} inputMode="numeric" placeholder="150000" className={`${field} mt-1`} />
            </label>
            <div>
              <label className="block text-xs text-shade-400">
                Buy it by
                <input type="date" value={until} min={monthsAhead(0)} max="9999-12-31" onChange={(event) => setUntil(event.target.value)} className={`${field} mt-1 [color-scheme:dark]`} />
              </label>
              <div className="mt-2 flex gap-2">
                {[3, 6, 12].map((count) => (
                  <button key={count} type="button" aria-pressed={until === monthsAhead(count)} onClick={() => setUntil(monthsAhead(count))} className="flex-1 rounded-full border border-shade-700 py-1 text-[11px] text-shade-300 aria-pressed:border-brand-500 aria-pressed:bg-brand-500/15 aria-pressed:text-white">
                    {count} months
                  </button>
                ))}
              </div>
            </div>
            {Number(price) > 0 && until && (
              <p className="rounded-2xl bg-brand-500/10 px-3 py-2 text-xs text-brand-200">
                Save {money(savingPlan(Number(price), 0, until).monthly)} a month to get there.
              </p>
            )}
            {list.length >= MAX_GOALS && <p role="alert" className="text-xs text-amber-300">You can keep up to {MAX_GOALS} goals. Delete one to add another.</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={list.length >= MAX_GOALS || !name.trim() || !(Number(price) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(until)} className={`${primary} flex-1`}>Start saving</Button>
              {list.length > 0 && (
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} aria-label="Close" className="h-11 rounded-full text-shade-400">
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </form>
        </Card>
      ) : (
        isClient && (
          <Button type="button" variant="outline" onClick={() => setOpen(true)} className="h-11 w-full rounded-full border-dashed border-shade-700 text-brand-300">
            <Plus className="mr-1.5 size-4" /> New goal
          </Button>
        )
      )}

      {isClient && state === "saving" && <p role="status" className="text-center text-xs text-shade-500">Saving...</p>}
      {isClient && state === "failed" && (
        <p role="alert" className="text-center text-xs text-amber-300">
          Not saved to your account yet. {error && `${error} `}<button type="button" onClick={retry} className="underline">Try again</button>
        </p>
      )}
      {note && <p role="status" className="text-center text-xs text-shade-400">{note}</p>}

      {isClient && !goals.length && <EmptyState icon={Wallet} title="No goals yet" text="Add one above, or tap “Save up” on a product." />}

      {list.map((goal) => (
        <GoalCard
          key={goal.id}
          goal={goal}
          onChange={(patch) => change(goal.id, patch)}
          onRemove={() => setGoals((all) => all.filter((item) => item.id !== goal.id))}
          onCheckPrice={() => checkPrice(goal)}
        />
      ))}
    </PageShell>
  );
}
