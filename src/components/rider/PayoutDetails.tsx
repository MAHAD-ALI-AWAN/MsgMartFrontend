"use client";

// How MsgMart pays the rider. Any number of ways can be on: cash, JazzCash, Easypaisa, a bank account.
import { useEffect, useState } from "react";
import { Banknote, Building2, Check, Landmark, Loader2, Smartphone } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { riderApi, type Payout, type PayoutOption } from "@/lib/rider";
import { cn } from "@/lib/utils";

const WAYS: Array<{ method: PayoutOption["method"]; label: string; note: string; icon: typeof Banknote }> = [
  { method: "cash", label: "Cash", note: "Paid in hand", icon: Banknote },
  { method: "jazzcash", label: "JazzCash", note: "Mobile wallet", icon: Smartphone },
  { method: "easypaisa", label: "Easypaisa", note: "Mobile wallet", icon: Smartphone },
  { method: "bank", label: "Bank account", note: "Bank transfer", icon: Building2 },
];
const empty = (method: PayoutOption["method"]): PayoutOption => ({ method, name: "", account: "", bank: "" });

export function PayoutDetails() {
  const [saved, setSaved] = useState<PayoutOption[] | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  /** The ways switched on in the form, each with what is written for it. */
  const [form, setForm] = useState<PayoutOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void riderApi<Payout | null>("payout").then((next) => {
      const options = next?.options ?? [];
      setSaved(options);
      setForm(options);
      setEditing(options.length === 0);
    }, (problem: Error) => { setSaved([]); setError(problem.message); });
  }, []);
  if (saved === undefined) return null;

  const on = (method: PayoutOption["method"]) => form.find((option) => option.method === method);
  const toggle = (method: PayoutOption["method"]) => setForm((old) => (old.some((option) => option.method === method) ? old.filter((option) => option.method !== method) : [...old, empty(method)]));
  const edit = (method: PayoutOption["method"], patch: Partial<PayoutOption>) => setForm((old) => old.map((option) => (option.method === method ? { ...option, ...patch } : option)));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.length) return setError("Turn on at least one way to be paid.");
    setBusy(true);
    setError("");
    try {
      const next = await riderApi<Payout | null>("payout", { options: form }, "PUT");
      setSaved(next?.options ?? []);
      setEditing(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not save.");
    }
    setBusy(false);
  }

  return (
    <Card icon={Landmark} title="How I want to be paid" description="Turn on every way you accept. MsgMart pays you through one of them. Only you and MsgMart's owner can see this.">
      {!editing ? (
        <div className="space-y-2">
          {saved.map((option) => {
            const way = WAYS.find((item) => item.method === option.method)!;
            return (
              <div key={option.method} className="flex items-start gap-3 rounded-xl bg-shade-900 p-3 text-sm">
                <way.icon className="mt-0.5 size-5 shrink-0 text-brand-300" />
                <div className="min-w-0">
                  <p className="font-semibold text-white">{way.label}{option.bank ? ` · ${option.bank}` : ""}</p>
                  {option.method === "cash" ? <p className="text-xs text-shade-400">Paid to you in hand</p> : <><p className="text-xs text-shade-300">{option.name}</p><p className="font-mono text-xs text-shade-200">{option.account}</p></>}
                </div>
              </div>
            );
          })}
          <Button variant="outline" onClick={() => setEditing(true)} className="rounded-full">Change</Button>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {WAYS.map(({ method, label, note, icon: Icon }) => {
              const active = Boolean(on(method));
              return (
                <button key={method} type="button" role="switch" aria-checked={active} onClick={() => toggle(method)} className={cn("relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-left", active ? "border-brand-400 bg-brand-500/15" : "border-shade-700")}>
                  <Icon className={cn("size-5", active ? "text-brand-200" : "text-shade-400")} />
                  <span className="text-sm font-semibold text-white">{label}</span>
                  <span className="text-[11px] text-shade-400">{note}</span>
                  {active && <Check className="absolute right-2 top-2 size-4 text-brand-200" />}
                </button>
              );
            })}
          </div>
          {WAYS.filter(({ method }) => method !== "cash" && on(method)).map(({ method, label }) => {
            const option = on(method)!;
            const wallet = method !== "bank";
            return (
              <div key={method} className="space-y-2 rounded-2xl border border-shade-800 p-3">
                <p className="text-xs font-semibold text-shade-200">{label}</p>
                {!wallet && <Input required minLength={2} maxLength={60} aria-label="Bank name" placeholder="Bank name" value={option.bank} onChange={(event) => edit(method, { bank: event.target.value })} />}
                <Input required minLength={2} maxLength={60} aria-label={`${label}: name on the account`} placeholder="Name on the account" value={option.name} onChange={(event) => edit(method, { name: event.target.value })} />
                <Input required minLength={6} maxLength={39} inputMode={wallet ? "tel" : "text"} aria-label={wallet ? `${label}: wallet phone number` : "Account number or IBAN"} placeholder={wallet ? "Wallet phone number, e.g. 03001234567" : "Account number or IBAN"} value={option.account} onChange={(event) => edit(method, { account: event.target.value })} />
              </div>
            );
          })}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <div className="flex gap-2">
            {saved.length > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => { setForm(saved); setEditing(false); setError(""); }} className="rounded-full">Cancel</Button>}
            <Button type="submit" disabled={busy} className="flex-1 rounded-full bg-brand-600 text-white hover:bg-brand-500">{busy && <Loader2 className="mr-1.5 size-4 animate-spin" />} Save</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
