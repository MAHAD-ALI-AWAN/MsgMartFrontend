"use client";

// The help center for payments: tell MsgMart a payment went wrong, with the order and a screenshot, and read the answer.
import { useCallback, useEffect, useState } from "react";
import { Loader2, LifeBuoy } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { ReceiptField } from "@/components/ReceiptField";
import { useSession } from "@/lib/session";
import { supportApi, TOPICS, type CaseRole, type HelpCase } from "@/lib/support";
import { cn } from "@/lib/utils";

const STATUS: Record<string, { text: string; style: string }> = {
  open: { text: "Waiting for MsgMart", style: "bg-amber-500/15 text-amber-200" },
  answered: { text: "Answered", style: "bg-sky-500/15 text-sky-200" },
  resolved: { text: "Solved", style: "bg-emerald-500/15 text-emerald-200" },
  rejected: { text: "Closed", style: "bg-shade-800 text-shade-300" },
};
const field = "w-full rounded-lg border border-shade-700 bg-shade-950/60 px-3 py-2 text-sm text-white placeholder:text-shade-500";

export function PaymentHelp() {
  const session = useSession();
  const [cases, setCases] = useState<HelpCase[]>([]);
  const [opening, setOpening] = useState(false);
  const [role, setRole] = useState<CaseRole>("buyer");
  const [topic, setTopic] = useState("card-failed");
  const [orderId, setOrderId] = useState("");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [reacting, setReacting] = useState(0);

  async function react(id: number, solved: boolean) {
    setReacting(id);
    try {
      await supportApi(`cases/${id}/${solved ? "solved" : "unsolved"}`, {});
      await load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not work.");
    } finally {
      setReacting(0);
    }
  }

  const load = useCallback(async () => {
    try {
      setCases(await supportApi<HelpCase[]>("cases"));
    } catch {
      setCases([]);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session?.accessToken) void load();
  }, [session?.accessToken, load]);
  // A request just sent is answered by MsgMart AI in the background: look again a few times until it has a reply.
  const waiting = cases.some((row) => row.status === "open" && !row.reply);
  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      void load();
      if (tries >= 8) clearInterval(timer);
    }, 4000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  if (!session?.accessToken) {
    return <Card icon={LifeBuoy} title="A payment went wrong?" description="Sign in to MsgMart to send us a payment problem and read our answer."><span /></Card>;
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const made = await supportApi<HelpCase>("cases", { role, topic, orderId: orderId ? Number(orderId) : 0, reference, message, ...(photo ? { photo } : {}) });
      setSent(made.status === "open" ? "Sent. MsgMart AI is checking your payment now: its answer appears below in a few seconds. If it cannot settle it, the MsgMart team answers here and you get a notification." : "MsgMart AI checked your payment. Its answer is below.");
      setOpening(false);
      setMessage("");
      setOrderId("");
      setReference("");
      setPhoto("");
      void load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "It could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card icon={LifeBuoy} title="A payment went wrong?" description="Card payment failed, money taken with no order, refund missing, or a shop or rider not paid. MsgMart AI checks your own orders and payments first; if it cannot settle it, our team does.">
        {sent && <p role="status" className="mb-2 text-xs text-emerald-300">{sent}</p>}
        {!opening ? (
          <Button type="button" onClick={() => { setOpening(true); setSent(""); }} className="h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">Report a payment problem</Button>
        ) : (
          <form onSubmit={send} className="space-y-3">
            <label className="block space-y-1 text-xs text-shade-300">I am a
              <select className={field} value={role} onChange={(event) => { const next = event.target.value as CaseRole; setRole(next); setTopic(TOPICS[next][0].id); }}>
                <option value="buyer">Buyer</option>
                <option value="seller">Shop owner</option>
                <option value="rider">Rider</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs text-shade-300">What happened
              <select className={field} value={topic} onChange={(event) => setTopic(event.target.value)}>
                {TOPICS[role].map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-xs text-shade-300">Order number (if there is one)
              <input className={field} inputMode="numeric" value={orderId} onChange={(event) => setOrderId(event.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="For example 128" />
            </label>
            <label className="block space-y-1 text-xs text-shade-300">Transaction id (from your bank, JazzCash, Easypaisa or card message)
              <input className={field} maxLength={64} value={reference} onChange={(event) => setReference(event.target.value)} />
            </label>
            <label className="block space-y-1 text-xs text-shade-300">Tell us what happened
              <textarea className={field} rows={4} maxLength={1000} required minLength={10} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="When did you pay, how much, and what did you see?" />
            </label>
            <ReceiptField label="Screenshot of the payment (optional, but it helps us a lot)" value={photo} onChange={setPhoto} onError={setError} required={false} />
            {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setOpening(false)} className="rounded-full border-shade-700">Cancel</Button>
              <Button type="submit" disabled={busy || message.trim().length < 10} className="h-11 flex-1 rounded-full bg-brand-600 text-white hover:bg-brand-500">{busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}{busy ? "Checking your payment…" : "Send"}</Button>
            </div>
          </form>
        )}
      </Card>
      {cases.length > 0 && (
        <Card title="My requests">
          <ul className="space-y-2">
            {cases.map((item) => (
              <li key={item.id} className="space-y-1 rounded-xl border border-shade-800 p-3 text-xs">
                <p className="flex items-start justify-between gap-2"><span className="font-semibold text-white">{item.topicLabel}{item.orderId ? ` · order #${item.orderId}` : ""}</span><span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px]", STATUS[item.status]?.style)}>{STATUS[item.status]?.text}</span></p>
                <p className="text-shade-300">{item.message}</p>
                {item.reply && <p className="rounded-lg bg-brand-500/10 p-2 text-brand-100"><b>{item.byAi ? "MsgMart AI" : "MsgMart"}:</b> {item.reply}</p>}
                {item.byAi && item.status === "answered" && (
                  <div className="flex gap-2 pt-1">
                    <Button type="button" disabled={reacting === item.id} onClick={() => void react(item.id, true)} className="h-9 flex-1 rounded-full bg-emerald-600 text-xs text-white hover:bg-emerald-500">That solved it</Button>
                    <Button type="button" variant="outline" disabled={reacting === item.id} onClick={() => void react(item.id, false)} className="h-9 flex-1 rounded-full border-shade-700 text-xs">Not solved, ask the team</Button>
                  </div>
                )}
                {item.byAi && item.status === "open" && <p className="text-[11px] text-amber-200">The AI could not settle this, so the MsgMart team is looking at it.</p>}
                <p className="text-shade-500">{new Date(item.createdAt).toLocaleDateString()}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
