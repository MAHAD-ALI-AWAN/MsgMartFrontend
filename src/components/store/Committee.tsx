"use client";

// A group's committee (BC): whose turn each month, and who has paid.
import { getCountry } from "@/lib/country";
import { useCallback, useEffect, useState } from "react";
import { Check, Dices, Loader2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatThreadItem } from "@/data/chats";
import { money, storeApi, type Committee } from "@/lib/store";
import { cn } from "@/lib/utils";

const REFRESH_MS = 5000;

interface State {
  me: number;
  committee: Committee | null;
}

export function CommitteePanel({ thread, canTell, onTell }: {
  thread: ChatThreadItem;
  canTell: boolean;
  onTell: (text: string) => void;
}) {
  const [state, setState] = useState<State>();
  const [amount, setAmount] = useState("");
  const [picked, setPicked] = useState<number[]>(() => thread.members?.map((member) => member.userId) ?? []);
  const [draw, setDraw] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [told, setTold] = useState(false);
  const [ending, setEnding] = useState(false);
  const path = `groups/${thread.groupId}/committee`;

  const refresh = useCallback(() => storeApi<State>(path).then(setState, (problem: Error) => setError(problem.message)), [path]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const person = (userId: number) => {
    const member = thread.members?.find((item) => item.userId === userId);
    return member?.name || member?.phone || "Someone who left";
  };
  const nameOf = (userId: number) => (userId === state?.me ? "You" : person(userId));

  async function change(sub: string, body?: unknown, method?: string) {
    setBusy(true);
    setError("");
    try {
      setState(await storeApi<State>(`${path}${sub}`, body, method));
      setTold(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  const note = error && <p role="alert" className="text-xs text-rose-300">{error}</p>;
  if (!state) return note || <Loader2 className="mx-auto size-5 animate-spin text-shade-400" aria-label="Loading" />;
  const committee = state.committee;

  if (!committee) {
    const monthly = Number(amount);
    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void change("", { amount: monthly, members: picked, draw });
        }}
      >
        <Input required inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, "").slice(0, 7))} placeholder={`Monthly amount per person (${getCountry().currency})`} aria-label="Monthly amount per person" className="h-10 border-shade-700 bg-shade-900 text-sm text-white placeholder:text-shade-500" />
        <fieldset className="space-y-1">
          <legend className="pb-1 text-xs text-shade-400">{draw ? "Who is in" : "Who is in: tap in the order of turns"}</legend>
          {thread.members?.map((member) => {
            const at = picked.indexOf(member.userId);
            return (
              <button key={member.userId} type="button" aria-pressed={at >= 0} onClick={() => setPicked((prev) => (at >= 0 ? prev.filter((id) => id !== member.userId) : [...prev, member.userId]))} className="flex w-full items-center gap-2 rounded-xl border border-shade-800 px-3 py-2 text-left text-xs text-shade-200 hover:bg-shade-900">
                <span className={cn("flex size-5 items-center justify-center rounded-full text-[10px] font-bold", at >= 0 ? "bg-brand-600 text-white" : "border border-shade-600")}>
                  {at >= 0 && (draw ? <Check className="size-3" /> : at + 1)}
                </span>
                <span className="truncate">{nameOf(member.userId)}</span>
              </button>
            );
          })}
        </fieldset>
        <label className="flex items-center gap-2 text-xs text-shade-200">
          <input type="checkbox" checked={draw} onChange={(event) => setDraw(event.target.checked)} className="size-4 accent-brand-500" />
          <Dices className="size-4 text-brand-300" /> Draw lots for the turns (parchi)
        </label>
        {monthly >= 500 && picked.length >= 2 && (
          <p className="rounded-xl bg-brand-500/10 px-3 py-2 text-xs text-brand-200">
            {picked.length} months · each month one member gets {money(monthly * picked.length)} (their own share included).
          </p>
        )}
        <Button type="submit" disabled={busy || monthly < 500 || picked.length < 2} className="h-10 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
          Start the committee
        </Button>
        <p className="text-center text-[11px] text-shade-500">No interest and no fee. MsgMart only keeps the account; you pay each other.</p>
        {note}
      </form>
    );
  }

  const { turns, round, paid, creatorId, createdAt } = committee;
  const done = round > turns.length;
  const receiver = turns[round - 1];
  const pot = committee.amount * turns.length;
  const month = (index: number) => {
    const date = new Date(createdAt);
    date.setDate(1);
    date.setMonth(date.getMonth() + index);
    return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  };
  const paidNow = paid[round] ?? [];
  const waiting = done ? [] : turns.filter((id) => id !== receiver && !paidNow.includes(id));
  const keeper = state.me === creatorId || state.me === receiver;

  return (
    <div className="space-y-3">
      <div className={cn("rounded-2xl border p-3", done ? "border-emerald-500/40 bg-emerald-500/10" : "border-brand-500/40 bg-brand-500/10")}>
        {done ? (
          <p className="text-sm font-semibold text-white">Committee complete. Everyone has had their turn.</p>
        ) : (
          <>
            <p className="text-xs text-shade-300">Month {round} of {turns.length} · {month(round - 1)}</p>
            <p className="text-sm font-semibold text-white">{state.me === receiver ? "Your turn" : `${person(receiver)}'s turn`} · {money(pot)}</p>
            <p className="text-xs text-shade-300">{money(committee.amount)} each · {paidNow.length} of {turns.length - 1} paid</p>
            {state.me === receiver && <p className="mt-1 text-xs text-brand-200">Once collected, you have {money(pot)} to shop with in MsgMart Store.</p>}
          </>
        )}
      </div>

      {!done && (
        <ul className="space-y-1" aria-label="This month's payments">
          {turns.filter((id) => id !== receiver).map((id) => {
            const has = paidNow.includes(id);
            return (
              <li key={id} className="flex items-center gap-2 text-xs text-shade-200">
                <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
                {keeper ? (
                  <Button type="button" variant="outline" size="xs" disabled={busy} aria-pressed={has} onClick={() => void change("/paid", { round, userId: id, paid: !has })} className={has ? "border-emerald-500/50 text-emerald-200" : "border-shade-700 text-shade-300"}>
                    {has ? "Paid ✓" : "Mark paid"}
                  </Button>
                ) : (
                  <span className={has ? "text-emerald-300" : "text-amber-300"}>{has ? "Paid" : "Not yet"}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ol className="space-y-1 rounded-2xl border border-shade-800 p-3 text-xs" aria-label="Turns">
        {turns.map((id, index) => (
          <li key={id} className={cn("flex justify-between gap-2", index + 1 === round ? "font-semibold text-white" : "text-shade-400")}>
            <span className="truncate">{index + 1}. {nameOf(id)}</span>
            <span className="shrink-0">{month(index)}{index + 1 < round ? " ✓" : ""}</span>
          </li>
        ))}
      </ol>

      {!done && (
        <Button
          type="button"
          variant="outline"
          disabled={!canTell || told || !waiting.length}
          onClick={() => {
            onTell(`📅 Committee ${month(round - 1)}: ${person(receiver)} ki baari (${money(pot)}).\n${money(committee.amount)} dena baqi: ${waiting.map(person).join(", ")}`);
            setTold(true);
          }}
          className="h-9 w-full rounded-full border-shade-700 text-xs text-shade-200"
        >
          <Megaphone className="mr-1.5 size-3.5" /> {told ? "Reminder sent" : "Send a reminder to the group"}
        </Button>
      )}

      {(state.me === creatorId || !thread.members?.some((member) => member.userId === creatorId)) && (
        <Button type="button" variant="ghost" size="xs" disabled={busy} onClick={() => (ending ? void change("", undefined, "DELETE") : setEnding(true))} className="w-full text-rose-300">
          {ending ? "Tap again to end and erase the record" : "End committee"}
        </Button>
      )}
      {note}
    </div>
  );
}
