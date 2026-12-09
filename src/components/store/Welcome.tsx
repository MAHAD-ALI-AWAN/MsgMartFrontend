import { BadgePercent, Banknote, Check, Truck } from "lucide-react";
import { DEFAULT_FRONT, discountOf, money, tintOf, type Catalog, type StoreCategory } from "@/lib/store";
import { cn } from "@/lib/utils";

export function CategoryGrid({ catalog, onPick }: { catalog: Catalog; onPick: (category: StoreCategory) => void }) {
  return (
    <ul className="grid w-full max-w-2xl grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
      {catalog.categories.map((category) => (
        <li key={category.id}>
          <button type="button" onClick={() => onPick(category)} className="group flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border border-shade-800 bg-shade-900 px-1.5 py-3 transition-colors hover:border-brand-500/50">
            <span aria-hidden className={cn("flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br to-shade-950 text-2xl transition-transform group-hover:scale-110", tintOf(category.id))}>
              {category.emoji}
            </span>
            <span className="text-center text-[11px] leading-tight font-medium text-shade-100">{category.name}</span>
            <span className="text-[10px] text-shade-500">{catalog.products.filter((product) => product.categoryId === category.id).length} items</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A perk line gets a picture that matches what it says. */
const perkIcon = (text: string) => (/deliver|ship/i.test(text) ? Truck : /cash|pay|cod\b/i.test(text) ? Banknote : Check);

/** The offer box; every part of it comes from the admin panel's settings. */
export function Banner({ catalog, onDeals }: { catalog: Catalog; onDeals: () => void }) {
  const front = { ...DEFAULT_FRONT, ...catalog.front };
  if (!front.show) return null;
  const best = Math.max(0, ...catalog.products.map(discountOf));
  // The offer only makes sense while the coupon is still on offer.
  const coupon = front.coupon === "*" ? catalog.coupons[0] : catalog.coupons.find((item) => item.code === front.coupon);
  const headline = front.headline.trim().replaceAll("{best}", String(best));
  const perks = front.perks.map((perk) => perk.trim().replaceAll("{freeFrom}", money(catalog.delivery.freeFrom))).filter(Boolean);
  return (
    <section aria-label="Offers" className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-brand-500/30 bg-gradient-to-br from-brand-600/50 via-brand-950 to-shade-950 p-5">
      <span aria-hidden className="pointer-events-none absolute -top-6 -right-4 rotate-12 text-[7rem] opacity-20">🛍️</span>
      {front.label.trim() && <p className="text-[11px] font-semibold tracking-widest text-brand-200 uppercase">{front.label}</p>}
      {headline && <h4 className="mt-1 text-xl leading-tight font-bold text-white">{headline}</h4>}
      {catalog.banner && <p className="relative mt-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium break-words text-white">{catalog.banner}</p>}
      {front.showCount && <p className="mt-1 text-xs text-shade-300">{catalog.products.length} {catalog.products.length === 1 ? "product" : "products"} in {catalog.categories.length} {catalog.categories.length === 1 ? "category" : "categories"}</p>}
      {front.button.trim() && (
        <button type="button" onClick={onDeals} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-brand-900 hover:bg-brand-50">
          <BadgePercent className="size-4" /> {front.button}
        </button>
      )}
      {coupon && (
        <p className="mt-3 text-[11px] text-brand-100">
          Use <span className="rounded-md border border-dashed border-brand-300 px-1.5 py-0.5 font-bold">{coupon.code}</span> for {coupon.about.toLowerCase().replace("pkr", "PKR")}
        </p>
      )}
      {perks.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-shade-200">
          {perks.map((perk, index) => {
            const Icon = perkIcon(perk);
            return <li key={index} className="flex items-center gap-1.5"><Icon className="size-3.5 text-brand-300" /> {perk}</li>;
          })}
        </ul>
      )}
    </section>
  );
}
