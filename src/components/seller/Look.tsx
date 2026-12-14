"use client";

// How the shop looks to buyers: the banner line and the offer box at the top.
import { useEffect, useState } from "react";
import { Loader2, Palette } from "lucide-react";
import { Card } from "@/components/PageShell";
import { field, money, primary } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { sellerApi, type SellerCoupon, type Shop } from "@/lib/seller";
import { DEFAULT_FRONT, type StoreFront } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Message } from "./ui";

export function Look({ shop, onSaved }: { shop: Shop; onSaved: (shop: Shop) => void }) {
  const usual: StoreFront = { ...DEFAULT_FRONT, label: shop.name, headline: shop.about.split("\n")[0]?.slice(0, 80) || `Welcome to ${shop.name}`, perks: [shop.freeDeliveryFrom ? "Free delivery over {freeFrom}" : "", "Cash on delivery or card", shop.city ? `Ships from ${shop.city}` : ""].filter(Boolean) };
  const [front, setFront] = useState<StoreFront>({ ...usual, ...shop.front });
  const [perks, setPerks] = useState(front.perks.join("\n"));
  const [banner, setBanner] = useState(shop.banner ?? "");
  const [coupons, setCoupons] = useState<SellerCoupon[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    sellerApi<{ coupons: SellerCoupon[] }>("coupons").then(({ coupons: list }) => setCoupons(list.filter((coupon) => coupon.active)), () => undefined);
  }, []);

  const set = (key: "label" | "headline" | "button") => (event: React.ChangeEvent<HTMLInputElement>) => setFront((old) => ({ ...old, [key]: event.target.value }));
  const shownCoupon = front.coupon === "*" ? coupons[0] : coupons.find((coupon) => coupon.code === front.coupon);
  const lines = perks.split("\n").map((perk) => perk.trim()).filter(Boolean).slice(0, 4);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const { shop: next } = await sellerApi<{ shop: Shop }>("look", { banner, front: { ...front, perks: lines.map((perk) => perk.slice(0, 60)) } }, "PUT");
      setSaved(true);
      onSaved(next);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card icon={Palette} title="Shop look" description="The banner and offer box buyers see first in your shop's chat. An empty line hides that part.">
      <form onSubmit={save} className="space-y-3">
        <label className="block text-xs text-shade-400">
          Banner (a one-line announcement, e.g. “Eid sale: 20% off everything”)
          <input className={field} value={banner} maxLength={200} onChange={(event) => setBanner(event.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm text-shade-200">
          <input type="checkbox" checked={front.show} onChange={(event) => setFront((old) => ({ ...old, show: event.target.checked }))} />
          Show the offer box
        </label>
        {front.show && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-shade-400">Small title<input className={field} value={front.label} maxLength={40} onChange={set("label")} /></label>
              <label className="text-xs text-shade-400">Button<input className={field} value={front.button} maxLength={24} onChange={set("button")} /></label>
            </div>
            <label className="block text-xs text-shade-400">
              Headline ({"{best}"} becomes your biggest discount)
              <input className={field} value={front.headline} maxLength={80} onChange={set("headline")} />
            </label>
            <label className="block text-xs text-shade-400">
              Coupon to show
              <select className={field} value={front.coupon} onChange={(event) => setFront((old) => ({ ...old, coupon: event.target.value }))}>
                <option value="*">The first active coupon</option>
                <option value="">None</option>
                {coupons.map((coupon) => <option key={coupon.code} value={coupon.code}>{coupon.code}</option>)}
              </select>
            </label>
            <label className="block text-xs text-shade-400">
              Perks, one per line, up to 4 ({"{freeFrom}"} becomes your free-delivery amount)
              <textarea className={cn(field, "h-24 py-2")} value={perks} onChange={(event) => setPerks(event.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm text-shade-200">
              <input type="checkbox" checked={front.showCount} onChange={(event) => setFront((old) => ({ ...old, showCount: event.target.checked }))} />
              Show how many products you have
            </label>
            <div aria-label="Preview" className="rounded-3xl border border-brand-500/30 bg-gradient-to-br from-brand-700/60 to-shade-900 p-4">
              <p className="text-xs text-shade-400">Preview (example numbers)</p>
              {front.label.trim() && <p className="mt-1 text-[11px] font-semibold tracking-widest text-brand-200 uppercase">{front.label}</p>}
              {front.headline.trim() && <p className="text-lg font-bold text-white">{front.headline.replaceAll("{best}", "20")}</p>}
              {front.button.trim() && <span className="mt-2 inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-shade-950">{front.button}</span>}
              {shownCoupon && <p className="mt-2 text-xs text-brand-100">Use <b>{shownCoupon.code}</b> for {shownCoupon.about.toLowerCase()}</p>}
              {!!lines.length && <p className="mt-2 text-xs text-shade-300">{lines.map((perk) => perk.replaceAll("{freeFrom}", money(shop.freeDeliveryFrom || 0))).join(" · ")}</p>}
            </div>
          </>
        )}
        <Message error={error} />
        {saved && <p className="text-sm text-emerald-300">Saved. Buyers see it the next time they open your shop.</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={() => { setFront(usual); setPerks(usual.perks.join("\n")); setBanner(""); }}>Start over</Button>
          <Button type="submit" className={cn(primary, "flex-1")} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Save look</Button>
        </div>
      </form>
    </Card>
  );
}
