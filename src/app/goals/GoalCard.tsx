"use client";

import { getCountry } from "@/lib/country";
import { useState } from "react";
import { CalendarDays, ExternalLink, PartyPopper, Plus, RefreshCw, Trash2, TrendingDown, Undo2 } from "lucide-react";
import { digits, field, money } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { goalStatus, isoDate, savingPlan, type GoalStatus } from "@/lib/money-plans";
import { cn } from "@/lib/utils";
import { CoinJar } from "./CoinJar";

export interface Goal {
  id: string;
  name: string;
  price: number;
  saved: number;
  /** "2027-03-15"; older goals have only the month. */
  until: string;
  url?: string;
  /** Price when the goal was made, to show a fall. */
  startPrice: number;
  createdAt?: number;
  deposits?: Array<{ amount: number; at: number }>;
}

/** The largest amount the account keeps. */
export const MAX_MONEY = 10_000_000_000;

const BADGES: Record<GoalStatus, { label: string; className: string }> = {
  reached: { label: "Reached", className: "bg-emerald-500/15 text-emerald-300" },
  "on-track": { label: "On track", className: "bg-brand-500/15 text-brand-300" },
  behind: { label: "Behind", className: "bg-amber-500/15 text-amber-300" },
  overdue: { label: "Date passed", className: "bg-rose-500/15 text-rose-300" },
};

const asDate = (value: string) => (value.length > 7 ? value : `${value}-01`);
const day = (at: number) => new Date(at).toLocaleDateString("en-US", { day: "numeric", month: "short" });

// Read only when money is added, from a tap or a submit.
const timeNow = () => Date.now();

function Ring({ percent, done }: { percent: number; done: boolean }) {
  const length = 2 * Math.PI * 26;
  return (
    <div className="relative size-16 shrink-0" role="progressbar" aria-label="Saved" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r="26" fill="none" strokeWidth="6" className="stroke-shade-800" />
        <circle cx="32" cy="32" r="26" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - percent / 100)} className={cn("transition-[stroke-dashoffset] duration-700", done ? "stroke-emerald-400" : "stroke-brand-400")} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white tabular-nums">{percent}%</span>
    </div>
  );
}

export function GoalCard({ goal, onChange, onRemove, onCheckPrice }: {
  goal: Goal;
  onChange: (patch: Partial<Goal>) => void;
  onRemove: () => void;
  onCheckPrice: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [drop, setDrop] = useState<{ amount: number; from: number; at: number } | null>(null);
  const plan = savingPlan(goal.price, goal.saved, goal.until);
  const status = goalStatus(goal);
  const done = status === "reached";
  const deposits = goal.deposits ?? [];

  function add(value: number) {
    if (!(value > 0)) return;
    onChange({ saved: Math.min(MAX_MONEY, goal.saved + value), deposits: [...deposits, { amount: value, at: timeNow() }].slice(-50) });
    setAmount("");
    setDrop({ amount: value, from: plan.percent, at: timeNow() });
  }

  function undo() {
    const last = deposits[deposits.length - 1];
    if (last) onChange({ saved: Math.max(0, goal.saved - last.amount), deposits: deposits.slice(0, -1) });
  }

  return (
    <article className={cn("overflow-hidden rounded-3xl border bg-shade-900/70 shadow-sm", done ? "border-emerald-500/40" : "border-shade-800")}>
      <div className="flex items-center gap-4 p-5">
        <Ring percent={plan.percent} done={done} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold text-white">{goal.name}</h3>
          <label className="mt-1 flex items-center gap-1.5 text-xs text-shade-400">
            <CalendarDays className="size-3.5" /> Buy by
            <input
              type="date"
              value={asDate(goal.until)}
              min={isoDate(new Date())}
              max="9999-12-31"
              onChange={(event) => /^\d{4}-\d{2}-\d{2}$/.test(event.target.value) && onChange({ until: event.target.value })}
              className="rounded-lg border border-shade-700 bg-shade-950/60 px-2 py-0.5 text-xs text-white [color-scheme:dark]"
            />
          </label>
          <span className={cn("mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", BADGES[status].className)}>{BADGES[status].label}</span>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-px border-y border-shade-800 bg-shade-800 text-center">
        {[
          { label: "Saved", value: money(goal.saved) },
          { label: "Remaining", value: money(plan.left) },
          { label: "Per month", value: done ? "—" : money(plan.monthly) },
        ].map((stat) => (
          <div key={stat.label} className="bg-shade-900 px-2 py-3">
            <dt className="text-[11px] text-shade-500">{stat.label}</dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-white tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-3 p-5">
        {goal.price < goal.startPrice && (
          <p className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            <TrendingDown className="size-4" /> Price fell by {money(goal.startPrice - goal.price)}
          </p>
        )}

        {done ? (
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-200">
            <PartyPopper className="size-4" /> You have enough to buy it.
          </p>
        ) : (
          <>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                add(Number(amount));
              }}
              className="flex gap-2"
            >
              <input value={amount} onChange={(event) => setAmount(digits(event.target.value))} inputMode="numeric" placeholder={`Amount (${getCountry().currency})`} aria-label={`Add money to ${goal.name}`} className={field} />
              <Button type="submit" disabled={!(Number(amount) > 0)} className="h-11 shrink-0 rounded-2xl bg-brand-600 px-4 text-white hover:bg-brand-500">
                <Plus className="mr-1 size-4" /> Add money
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {[...new Set([1000, 5000, plan.monthly])].map((value) => (
                <button key={value} type="button" onClick={() => add(value)} className="rounded-full border border-shade-700 px-3 py-1 text-[11px] text-shade-300 hover:border-brand-500/50 hover:text-white">
                  +{value.toLocaleString("en-US")}
                </button>
              ))}
            </div>
          </>
        )}

        {deposits.length > 0 && (
          <div className="rounded-2xl bg-shade-950/60 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] text-shade-500">
              <span>Recent deposits</span>
              <button type="button" onClick={undo} className="flex items-center gap-1 text-shade-300 hover:text-white"><Undo2 className="size-3" /> Undo last</button>
            </div>
            <ul className="mt-1">
              {deposits.slice(-3).reverse().map((deposit) => (
                <li key={deposit.at} className="flex justify-between py-0.5 text-xs">
                  <span className="text-shade-400">{day(deposit.at)}</span>
                  <span className="text-emerald-300 tabular-nums">+{money(deposit.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <span className="text-shade-500">Price {money(goal.price)}</span>
          {goal.url && (
            <>
              <button type="button" onClick={onCheckPrice} className="flex items-center gap-1 text-brand-300 hover:text-brand-200"><RefreshCw className="size-3" /> Check price</button>
              <a href={goal.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-300 hover:text-brand-200"><ExternalLink className="size-3" /> Store</a>
            </>
          )}
          {confirming ? (
            <span className="ml-auto flex gap-3">
              <button type="button" onClick={onRemove} className="font-semibold text-rose-300">Delete goal</button>
              <button type="button" onClick={() => setConfirming(false)} className="text-shade-400">Cancel</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} aria-label={`Delete ${goal.name}`} className="ml-auto text-shade-500 hover:text-rose-300"><Trash2 className="size-4" /></button>
          )}
        </div>
      </div>
      {drop && <CoinJar key={drop.at} amount={drop.amount} from={drop.from} percent={plan.percent} onDone={() => setDrop(null)} />}
    </article>
  );
}
