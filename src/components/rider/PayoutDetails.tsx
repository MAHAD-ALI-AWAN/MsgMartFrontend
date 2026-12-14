"use client";

// Where MsgMart sends the rider's pay: a bank account or a mobile wallet.
import { useEffect, useState } from "react";
import { Landmark, Loader2 } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { riderApi, type Payout } from "@/lib/rider";
import { cn } from "@/lib/utils";

const METHODS: Array<[Payout["method"], string]> = [["jazzcash", "JazzCash"], ["easypaisa", "Easypaisa"], ["bank", "Bank account"]];

export function PayoutDetails() {
  const [saved, setSaved] = useState<Payout | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Payout>({ method: "jazzcash", name: "", account: "", bank: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void riderApi<Payout | null>("payout").then((next) => {
      setSaved(next);
      if (next) setForm(next);
      else setEditing(true);
    }, (problem: Error) => { setSaved(null); setError(problem.message); });
  }, []);
  if (saved === undefined) return null;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const next = await riderApi<Payout | null>("payout", form, "PUT");
      setSaved(next);
      setEditing(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not save.");
    }
    setBusy(false);
  }

  const wallet = form.method !== "bank";
  return (
    <Card icon={Landmark} title="Where to send my pay" description="MsgMart pays you here. Only you and MsgMart's owner can see it.">
      {!editing && saved ? (
        <div className="space-y-1 text-sm text-shade-200">
          <p className="font-semibold text-white">{METHODS.find(([value]) => value === saved.method)?.[1]}{saved.bank ? ` · ${saved.bank}` : ""}</p>
          <p>{saved.name}</p>
          <p className="font-mono text-shade-300">{saved.account}</p>
          <Button variant="outline" onClick={() => setEditing(true)} className="mt-2 rounded-full">Change</Button>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-2.5">
          <div role="radiogroup" aria-label="How to be paid" className="grid grid-cols-3 gap-1.5">
            {METHODS.map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={form.method === value} onClick={() => setForm({ ...form, method: value })} className={cn("rounded-full border px-2 py-1.5 text-xs", form.method === value ? "border-brand-400 bg-brand-500/20 text-brand-100" : "border-shade-700 text-shade-300")}>{label}</button>
            ))}
          </div>
          {!wallet && <Input required minLength={2} maxLength={60} aria-label="Bank name" placeholder="Bank name" value={form.bank} onChange={(event) => setForm({ ...form, bank: event.target.value })} />}
          <Input required minLength={2} maxLength={60} aria-label="Name on the account" placeholder="Name on the account" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Input required minLength={6} maxLength={39} inputMode={wallet ? "tel" : "text"} aria-label={wallet ? "Wallet phone number" : "Account number or IBAN"} placeholder={wallet ? "Phone number of the wallet, e.g. 03001234567" : "Account number or IBAN"} value={form.account} onChange={(event) => setForm({ ...form, account: event.target.value })} />
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <div className="flex gap-2">
            {saved && <Button type="button" variant="outline" disabled={busy} onClick={() => { setForm(saved); setEditing(false); setError(""); }} className="rounded-full">Cancel</Button>}
            <Button type="submit" disabled={busy} className="flex-1 rounded-full bg-brand-600 text-white hover:bg-brand-500">{busy && <Loader2 className="mr-1.5 size-4 animate-spin" />} Save</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
