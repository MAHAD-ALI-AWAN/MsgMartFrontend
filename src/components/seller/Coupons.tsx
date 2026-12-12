"use client";

// The shop's own coupon codes, like MsgMart's, good only in this shop.
import { getCountry } from "@/lib/country";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, TicketPercent, Trash2 } from "lucide-react";
import { Card } from "@/components/PageShell";
import { field, money, primary } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { sellerApi, type CouponKind, type SellerCoupon } from "@/lib/seller";
import { cn } from "@/lib/utils";
import { Message } from "./ui";

const KINDS: Array<{ id: CouponKind; label: string }> = [
  { id: "percent", label: "% off" },
  { id: "amount", label: "Rupees off" },
  { id: "delivery", label: "Free delivery" },
];
const EMPTY: SellerCoupon = { code: "", about: "", kind: "percent", value: 10, maxDiscount: 0, minimum: 0, firstOrderOnly: false, active: true };

/** What a buyer reads about the code, written from its terms. */
export function describeCoupon(coupon: SellerCoupon) {
  const what = coupon.kind === "percent" ? `${coupon.value}% off${coupon.maxDiscount ? `, up to ${money(coupon.maxDiscount)}` : ""}` : coupon.kind === "amount" ? `${money(coupon.value)} off` : "Free delivery";
  return [what, coupon.minimum ? `on orders of ${money(coupon.minimum)} or more` : "", coupon.firstOrderOnly ? "on your first order" : ""].filter(Boolean).join(" ");
}

function Editor({ start, onDone }: { start: SellerCoupon; onDone: (list?: SellerCoupon[]) => void }) {
  const [form, setForm] = useState(start);
  const [aboutTouched, setAboutTouched] = useState(Boolean(start.code));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const about = aboutTouched ? form.about : describeCoupon(form);
  const number = (key: "value" | "maxDiscount" | "minimum") => (event: React.ChangeEvent<HTMLInputElement>) => setForm((old) => ({ ...old, [key]: Number(event.target.value.replace(/\D/g, "").slice(0, 8)) || 0 }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { coupons } = await sellerApi<{ coupons: SellerCoupon[] }>("coupons", { ...form, about: about.slice(0, 120) }, "PUT");
      onDone(coupons);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={start.code ? `Edit ${start.code}` : "New coupon"}>
      <form onSubmit={save} className="space-y-3">
        <label className="block text-xs text-shade-400">
          Code (capital letters and digits)
          <input className={cn(field, "uppercase")} value={form.code} disabled={Boolean(start.code)} onChange={(event) => setForm((old) => ({ ...old, code: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20) }))} minLength={3} required placeholder="e.g. EID20" />
        </label>
        <div role="radiogroup" aria-label="Kind of coupon" className="grid grid-cols-3 gap-2">
          {KINDS.map((kind) => (
            <button key={kind.id} type="button" role="radio" aria-checked={form.kind === kind.id} onClick={() => setForm((old) => ({ ...old, kind: kind.id }))} className={cn("h-10 rounded-xl border text-sm", form.kind === kind.id ? "border-brand-500 bg-brand-500/15 text-white" : "border-shade-700 text-shade-300")}>
              {kind.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {form.kind !== "delivery" && (
            <label className="text-xs text-shade-400">{form.kind === "percent" ? "Percent off" : "Rupees off"}<input className={field} inputMode="numeric" value={form.value || ""} onChange={number("value")} required /></label>
          )}
          {form.kind === "percent" && (
            <label className="text-xs text-shade-400">At most ({getCountry().currency}, 0 = no limit)<input className={field} inputMode="numeric" value={String(form.maxDiscount)} onChange={number("maxDiscount")} /></label>
          )}
          <label className="text-xs text-shade-400">Order of at least ({getCountry().currency})<input className={field} inputMode="numeric" value={String(form.minimum)} onChange={number("minimum")} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm text-shade-200">
          <input type="checkbox" checked={form.firstOrderOnly} onChange={(event) => setForm((old) => ({ ...old, firstOrderOnly: event.target.checked }))} />
          Only for a buyer&apos;s first order from your shop
        </label>
        <label className="block text-xs text-shade-400">
          What buyers read
          <input className={field} value={about} maxLength={120} onChange={(event) => { setAboutTouched(true); setForm((old) => ({ ...old, about: event.target.value })); }} />
        </label>
        <label className="flex items-center gap-2 text-sm text-shade-200">
          <input type="checkbox" checked={form.active} onChange={(event) => setForm((old) => ({ ...old, active: event.target.checked }))} />
          Buyers can use it now
        </label>
        <Message error={error} />
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={() => onDone()}>Back</Button>
          <Button type="submit" className={cn(primary, "flex-1")} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Save coupon</Button>
        </div>
      </form>
    </Card>
  );
}

export function Coupons() {
  const [coupons, setCoupons] = useState<SellerCoupon[] | null>(null);
  const [editing, setEditing] = useState<SellerCoupon | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => sellerApi<{ coupons: SellerCoupon[] }>("coupons").then(({ coupons: list }) => setCoupons(list), (problem: Error) => setError(problem.message)), []);
  useEffect(() => void load(), [load]);

  async function remove(code: string) {
    if (!window.confirm(`Delete the coupon ${code}? Buyers can no longer use it.`)) return;
    try {
      setCoupons((await sellerApi<{ coupons: SellerCoupon[] }>(`coupons/${code}`, undefined, "DELETE")).coupons);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  if (editing) return <Editor start={editing} onDone={(list) => { setEditing(null); if (list) setCoupons(list); }} />;
  return (
    <Card icon={TicketPercent} title="Coupons" description="Codes buyers type at checkout in your shop. They show in your shop's offer box and the assistant suggests the best one.">
      <Message error={error} />
      <Button className="mb-3 rounded-full bg-brand-600 text-white hover:bg-brand-500" onClick={() => setEditing(EMPTY)}><Plus className="size-4" />New coupon</Button>
      {!coupons ? <Loader2 className="size-5 animate-spin text-shade-400" /> : !coupons.length ? <p className="text-sm text-shade-400">No coupons yet. A first-order code like WELCOME10 brings new buyers in.</p> : (
        <ul className="divide-y divide-shade-800">
          {coupons.map((coupon) => (
            <li key={coupon.code} className="flex items-center gap-3 py-2.5">
              <span className="rounded-lg border border-dashed border-brand-400 px-2 py-1 text-sm font-bold text-brand-200">{coupon.code}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-white">{coupon.about}</p>
                {!coupon.active && <p className="text-xs text-amber-300">Paused: buyers cannot use it</p>}
              </div>
              <Button variant="outline" className="rounded-full" onClick={() => setEditing(coupon)}>Edit</Button>
              <Button variant="ghost" size="icon" aria-label={`Delete ${coupon.code}`} className="rounded-full text-rose-300" onClick={() => void remove(coupon.code)}><Trash2 className="size-4" /></Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
