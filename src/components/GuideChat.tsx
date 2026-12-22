"use client";

// The MsgMart Guide: a Premium chat that knows how the whole app works and answers about the person's own orders.
import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PremiumCard, usePremium } from "@/components/PremiumCard";
import { storeApi } from "@/lib/store";

interface Turn {
  role: "user" | "guide";
  text: string;
}

const IDEAS = ["How do I cancel an order?", "Mera order kahan hai?", "How do I open my shop?", "What does Premium give me?"];

export function GuideChat() {
  const premium = usePremium();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, busy]);

  if (!premium) return <Loader2 className="mx-auto mt-10 size-5 animate-spin text-shade-500" aria-label="Loading" />;
  if (!premium.premium)
    return (
      <div className="h-full space-y-3 overflow-y-auto p-4">
        <div className="flex items-start gap-3 rounded-2xl border border-brand-500/30 bg-brand-500/10 p-3 text-sm text-shade-200">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-brand-300" />
          <p>The MsgMart Guide is part of Premium. Ask it anything about the app: how to cancel, return, sell, deliver, or where your order is.</p>
        </div>
        <PremiumCard />
      </div>
    );

  async function send(question: string) {
    const asked = question.trim();
    if (!asked || busy) return;
    const history = turns.slice(-8);
    setTurns((old) => [...old, { role: "user", text: asked }]);
    setText("");
    setError("");
    setBusy(true);
    try {
      const { reply } = await storeApi<{ reply: string }>("guide", { text: asked, history });
      setTurns((old) => [...old, { role: "guide", text: reply }]);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The guide could not answer just now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {!turns.length && (
          <div className="space-y-3 text-sm text-shade-300">
            <p className="flex items-center gap-2 font-medium text-white"><Sparkles className="size-4 text-brand-300" /> Ask me anything about MsgMart</p>
            <p className="text-xs text-shade-400">I can explain how the app works and look at your latest orders. Write in English, Urdu or Roman Urdu.</p>
            <div className="flex flex-wrap gap-2">
              {IDEAS.map((idea) => (
                <button key={idea} type="button" onClick={() => void send(idea)} className="rounded-full border border-shade-700 px-3 py-1.5 text-xs text-shade-200 hover:bg-shade-800">{idea}</button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn, index) => (
          <div key={index} className={`max-w-[88%] whitespace-pre-line break-words rounded-2xl px-3 py-2 text-sm ${turn.role === "user" ? "ml-auto bg-brand-600 text-white" : "bg-shade-800 text-shade-100"}`}>{turn.text}</div>
        ))}
        {busy && <div className="flex w-fit items-center gap-2 rounded-2xl bg-shade-800 px-3 py-2 text-xs text-shade-400"><Loader2 className="size-3.5 animate-spin" /> Thinking…</div>}
        {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
        <div ref={end} />
      </div>
      <form className="flex items-center gap-2 border-t border-shade-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={(event) => { event.preventDefault(); void send(text); }}>
        <input value={text} onChange={(event) => setText(event.target.value)} maxLength={500} placeholder="Ask the guide…" aria-label="Ask the guide" className="h-10 min-w-0 flex-1 rounded-full border border-shade-700 bg-shade-900 px-4 text-sm text-white outline-none focus-visible:border-brand-500" />
        <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Send" className="rounded-full"><Send className="size-4" /></Button>
      </form>
    </div>
  );
}
