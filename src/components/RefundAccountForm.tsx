"use client";

// Where MsgMart sends a buyer's money back when an order paid online is cancelled or returned.
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { storeApi } from "@/lib/store";

export interface RefundAccount {
  method: string;
  account: string;
  name: string;
}

export const hasRefundAccount = (value: RefundAccount | null | undefined) => Boolean(value?.method && value.account && value.name);

/** The saved account, or null until it has loaded. `reload` asks again after a change. */
export function useRefundAccount() {
  const [value, setValue] = useState<RefundAccount | null>(null);
  useEffect(() => {
    let live = true;
    storeApi<RefundAccount>("refund-account").then((next) => live && setValue(next), () => undefined);
    return () => { live = false; };
  }, []);
  return [value, setValue] as const;
}

const FIELD = "h-10 w-full rounded-xl border border-shade-700 bg-shade-900 px-3 text-sm text-white placeholder:text-shade-500";

export function RefundAccountForm({ initial, onSaved, compact = false }: { initial?: RefundAccount | null; onSaved?: (account: RefundAccount) => void; compact?: boolean }) {
  const [form, setForm] = useState<RefundAccount>({ method: initial?.method || "Easypaisa", account: initial?.account ?? "", name: initial?.name ?? "" });
  const [saved, setSaved] = useState(hasRefundAccount(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (next: Partial<RefundAccount>) => { setForm({ ...form, ...next }); setSaved(false); setError(""); };

  async function save() {
    setBusy(true);
    setError("");
    try {
      const account = await storeApi<RefundAccount>("refund-account", { method: form.method, account: form.account.trim(), name: form.name.trim() }, "PUT");
      setSaved(true);
      onSaved?.(account);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "It could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={compact ? "space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3" : "space-y-3 px-4 py-4"}>
      <p className={compact ? "text-xs text-amber-100" : "text-xs text-shade-300"}>
        If an order you paid online is cancelled or returned, MsgMart sends your money back to this account. It is needed once, before your first order.
      </p>
      <select className={FIELD} value={form.method} onChange={(event) => set({ method: event.target.value })} aria-label="Refund method">
        {["Easypaisa", "JazzCash", "Bank transfer", "Raast"].map((method) => <option key={method}>{method}</option>)}
      </select>
      <input className={FIELD} placeholder="Account or phone number" value={form.account} onChange={(event) => set({ account: event.target.value })} aria-label="Refund account number" maxLength={40} />
      <input className={FIELD} placeholder="Name on the account" value={form.name} onChange={(event) => set({ name: event.target.value })} aria-label="Name on the refund account" maxLength={80} />
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      <Button type="button" disabled={busy || saved || form.account.trim().length < 6 || form.name.trim().length < 2} onClick={() => void save()} className="h-10 w-full rounded-full">
        {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        {saved ? "Saved" : "Save refund account"}
      </Button>
    </div>
  );
}
