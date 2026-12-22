"use client";

import { RiderTrack } from "@/components/store/RiderTrack";
import { ShareDelivery } from "@/components/seller/ShareDelivery";
import { cityNames, cityOf, useDeliveryCities } from "@/lib/delivery-cities";
import { apiFetch } from "@/lib/api-client";
import { getCountry } from "@/lib/country";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BadgeCheck, Clapperboard, FileSpreadsheet, Ellipsis, ImagePlus, LayoutDashboard, Loader2, MessageSquare, Package, PackageX, Palette, Percent, Plus, Settings, ShoppingBag, Sparkles, Star, Store, TicketPercent, Wallet, X } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { ProductArt } from "@/components/store/ProductArt";
import { Coupons } from "@/components/seller/Coupons";
import { ImportProducts } from "@/components/seller/ImportProducts";
import { Look } from "@/components/seller/Look";
import { Reels } from "@/components/seller/Reels";
import { Reviews } from "@/components/seller/Reviews";
import { AiWriter } from "@/components/seller/AiWriter";
import { Wishes } from "@/components/seller/Wishes";
import { Messages } from "@/components/seller/Messages";
import { Money } from "@/components/seller/Money";
import { Score } from "@/components/seller/Score";
import { Settle } from "@/components/seller/Settle";
import { MoneyBoard, OpenSwitch, PayoutAccount, ShareShop } from "@/components/seller/ShopTools";
import { Tips } from "@/components/seller/Tips";
import { Message, small } from "@/components/seller/ui";
import { field, money, primary, SignInGate } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { PremiumCard } from "@/components/PremiumCard";
import { getAccessToken } from "@/lib/session";
import { VideoRecorder } from "@/components/store/VideoRecorder";
import { uploadVideo } from "@/lib/video-upload";
import { COURIERS, sellerApi, uploadProductPhoto, type ProductForm, type Variant, type SellerOrder, type SellerProduct, type SellerReturn, type SellerStats, type Shop, type StoreCategory } from "@/lib/seller";
import { toProductPhoto, toSearchImage } from "@/lib/photo";
import { cn } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

type Tab = "home" | "messages" | "products" | "reels" | "orders" | "returns" | "coupons" | "look" | "reviews" | "money" | "shop";
type Icon = React.ComponentType<{ className?: string }>;
/** The five buttons always at the bottom of the phone. */
const MAIN: Array<{ id: Tab; label: string; icon: Icon }> = [
  { id: "home", label: "Home", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "products", label: "Products", icon: Package },
  { id: "messages", label: "Messages", icon: MessageSquare },
];
/** Everything else, in the "More" sheet. */
const MORE: Array<{ id: Tab; label: string; about: string; icon: Icon }> = [
  { id: "returns", label: "Returns", about: "Problem reports from buyers", icon: PackageX },
  { id: "money", label: "Money", about: "What you owe and earned", icon: Wallet },
  { id: "coupons", label: "Coupons", about: "Codes for your buyers", icon: TicketPercent },
  { id: "reels", label: "Reels", about: "Short videos of your products", icon: Clapperboard },
  { id: "reviews", label: "Reviews", about: "What buyers say", icon: Star },
  { id: "look", label: "Shop look", about: "Banner, colours and offers", icon: Palette },
  { id: "shop", label: "Shop details", about: "Name, delivery and who delivers", icon: Settings },
];
const TITLE: Record<Tab, string> = { home: "Dashboard", messages: "Messages", products: "Products", reels: "Reels", orders: "Orders", returns: "Returns", coupons: "Coupons", look: "Shop look", reviews: "Reviews", money: "Money", shop: "Shop details" };
const STATUS_LABEL: Record<string, string> = { placed: "New", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
const NEXT_LABEL: Record<string, string> = { packed: "Mark packed", shipped: "Mark shipped", delivered: "Mark delivered", cancelled: "Cancel order", refused: "Buyer refused it", itemproblem: "Item wrong or damaged" };
/** "Wed 5:00 PM", in the phone's own time. */
const when = (at: string) => new Date(at).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });


/** "1,000" is 1000 and empty is 0; anything that is not whole rupees (or a whole count) is null. */
function whole(text: string) {
  const clean = text.replace(/[,\s]/g, "");
  return /^\d*(\.0*)?$/.test(clean) ? Number.parseInt(clean || "0", 10) || 0 : null;
}

/** Opening the shop, or changing its details. */
function ShopForm({ shop, onSaved }: { shop: Shop | null; onSaved: (shop: Shop) => void }) {
  const [form, setForm] = useState({
    name: shop?.name ?? "",
    about: shop?.about ?? "",
    emoji: shop?.emoji ?? "🏪",
    city: shop?.city ?? "",
    deliveryFee: String(shop?.deliveryFee ?? 200),
    freeDeliveryFrom: String(shop?.freeDeliveryFrom ?? 0),
    deliveryBy: (shop?.deliveryBy ?? "shop") as "shop" | "msgmart",
    pickupAddress: shop?.pickupAddress ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // Typing the city changes this at once; the saved pin counts when there is one.
  const cities = useDeliveryCities();
  const inCity = cities ? cityOf(cities, form.city, shop?.lat, shop?.lng) : null;
  // Until the list of cities has loaded the choice is left open; the server checks it when saved.
  const canMsgmart = shop?.deliveryBy === "msgmart" || !cities || inCity !== null;
  // Outside the cities MsgMart delivers in, the choice is always "I deliver myself".
  const deliveryBy = canMsgmart ? form.deliveryBy : "shop";
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((old) => ({ ...old, [key]: event.target.value }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaved(false);
    const deliveryFee = whole(form.deliveryFee);
    const freeDeliveryFrom = whole(form.freeDeliveryFrom);
    if (deliveryFee === null || freeDeliveryFrom === null) return setError("Write delivery amounts in whole rupees, for example 200.");
    setBusy(true);
    try {
      const { shop: next } = await sellerApi<{ shop: Shop }>("shop", { ...form, deliveryBy, deliveryFee, freeDeliveryFrom }, "PUT");
      setSaved(true);
      onSaved(next);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid grid-cols-[5rem_1fr] gap-2">
        <label className="text-xs text-shade-400">Icon<input className={field} value={form.emoji} onChange={set("emoji")} maxLength={16} required /></label>
        <label className="text-xs text-shade-400">Shop name<input className={field} value={form.name} onChange={set("name")} minLength={2} maxLength={60} required placeholder="e.g. Ali Electronics" /></label>
      </div>
      <label className="block text-xs text-shade-400">
        About your shop
        <textarea className={cn(field, "h-20 py-2")} value={form.about} onChange={set("about")} maxLength={300} placeholder="What you sell, in a line or two" />
      </label>
      <label className="block text-xs text-shade-400">City you ship from<input className={field} value={form.city} onChange={set("city")} maxLength={60} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-shade-400">Delivery fee ({getCountry().currency})<input className={field} inputMode="numeric" value={form.deliveryFee} onChange={set("deliveryFee")} /></label>
        <label className="text-xs text-shade-400">Free delivery from (0 = never)<input className={field} inputMode="numeric" value={form.freeDeliveryFrom} onChange={set("freeDeliveryFrom")} /></label>
      </div>
      <label className="block text-xs text-shade-400">
        Pickup address (optional)
        <input className={field} value={form.pickupAddress} onChange={set("pickupAddress")} maxLength={200} placeholder="e.g. Shop 4, Main Bazaar, I-14" />
        <span className="mt-1 block text-[11px] leading-snug text-shade-500">Fill this in to let buyers collect orders from your shop themselves, with no delivery charge. Leave it empty to only deliver.</span>
      </label>
      <fieldset className="space-y-2">
        <legend className="text-xs text-shade-400">Who delivers your orders?</legend>
        {([["shop", "I deliver myself", `You pack, ship and deliver. MsgMart adds a small delivery charge to each order; you keep what you collect and, once an order is delivered, you pay that charge to MsgMart (it is added to what you owe).`], ["msgmart", "MsgMart delivers", "You only pack the order. MsgMart picks it up and delivers it, and keeps its delivery charge. You do not pay it."]] as const).map(([value, label, about]) => (
          // MsgMart's riders are only in the cities staff listed: the choice is shown to everyone, but cannot be picked elsewhere (a shop already on it keeps it).
          <label key={value} className={cn("block rounded-2xl border p-3 text-sm", value === "msgmart" && !canMsgmart ? "cursor-not-allowed opacity-50" : "cursor-pointer", deliveryBy === value ? "border-brand-400 bg-brand-500/15 text-white" : "border-shade-700 bg-shade-900 text-shade-300")}>
            <input type="radio" name="deliveryBy" className="mr-2 accent-brand-500" disabled={value === "msgmart" && !canMsgmart} checked={deliveryBy === value} onChange={() => setForm((prev) => ({ ...prev, deliveryBy: value }))} />
            {label}
            <span className="mt-1 block text-[11px] leading-snug text-shade-400">{about}</span>
            {value === "msgmart" && cities && (inCity
              ? <span className="mt-1 block text-[11px] font-medium text-emerald-300">Available in your city ({inCity.name}).</span>
              : <span className="mt-1 block text-[11px] font-medium text-amber-300">Not available in your city yet. MsgMart delivery runs only in {cityNames(cities)} for now.</span>)}
          </label>
        ))}
        {deliveryBy === "msgmart" && <PremiumCard compact why="MsgMart delivery is for Premium shops. Without Premium you cannot save this choice, and buyers cannot order with MsgMart delivery." />}
      </fieldset>
      <Message error={error} />
      {saved && <p className="text-sm text-emerald-300">Saved.</p>}
      <Button type="submit" className={primary} disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        {shop ? "Save details" : "Open my shop"}
      </Button>
    </form>
  );
}

const EMPTY_PRODUCT: ProductForm = { categoryId: "", brand: "", name: "", price: 0, oldPrice: 0, stock: 1, emoji: "📦", description: "", specs: [], active: true, variants: [] };

function ProductEditor({ product, categories, onDone }: { product: SellerProduct | null; categories: StoreCategory[]; onDone: () => void }) {
  const [form, setForm] = useState<ProductForm>(
    product
      ? { categoryId: product.categoryId, brand: product.brand, name: product.name, price: product.price, oldPrice: product.oldPrice ?? 0, stock: product.stock, emoji: product.emoji, description: product.description, specs: product.specs, active: product.active, variants: product.variants ?? [] }
      : { ...EMPTY_PRODUCT, categoryId: categories[0]?.id ?? "" },
  );
  const [specs, setSpecs] = useState(form.specs.join("\n"));
  /** The numbers as typed, so "99.50" is not silently read as 9950. */
  const [typed, setTyped] = useState({ price: String(form.price || ""), oldPrice: String(form.oldPrice || ""), stock: String(form.stock) });
  /** Set once the product exists, so saving again after a failed photo changes it instead of adding another. */
  const [savedId, setSavedId] = useState(product?.id ?? 0);
  /** A new photo picked here, made small; sent once the product is saved. */
  const [photo, setPhoto] = useState<{ file: Blob; url: string } | null>(null);
  /** The saved photo is to be taken off. */
  const [dropPhoto, setDropPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const text = (key: "brand" | "name" | "emoji" | "description" | "categoryId") => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((old) => ({ ...old, [key]: event.target.value }));
  const number = (key: "price" | "oldPrice" | "stock") => (event: React.ChangeEvent<HTMLInputElement>) => setTyped((old) => ({ ...old, [key]: event.target.value.replace(/[^\d.,]/g, "").slice(0, 12) }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const variants = form.variants.filter((variant) => variant.label.trim());
    const price = whole(typed.price);
    const oldPrice = whole(typed.oldPrice);
    const stock = variants.length ? variants.reduce((sum, variant) => sum + variant.stock, 0) : whole(typed.stock);
    if (price === null || oldPrice === null || stock === null) return setError("Write prices in whole rupees and stock as a whole number, for example 100.");
    if (oldPrice && oldPrice <= price) return setError("Old price must be higher than the price. Leave it empty if there is no discount.");
    setBusy(true);
    try {
      const body = { ...form, brand: form.brand.trim() || "Generic", price, oldPrice, variants, stock, specs: specs.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 8) };
      const saved = await sellerApi<{ id: number }>(savedId ? `products/${savedId}` : "products", body, savedId ? "PUT" : "POST");
      setSavedId(saved.id);
      if (photo) await uploadProductPhoto(saved.id, photo.file);
      else if (dropPhoto && product?.image) await sellerApi(`products/${saved.id}/image`, undefined, "DELETE");
      onDone();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const small = await toProductPhoto(file);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ file: small, url: URL.createObjectURL(small) });
      setDropPhoto(false);
    } catch {
      setError("That file is not a photo we can use. Try a JPG or PNG.");
    }
  }

  const shown = photo?.url ?? (!dropPhoto && product?.image ? `${API_URL}/store/images/${product.image}` : "");

  return (
    <Card title={product ? `Edit ${product.name}` : "New product"}>
      <form onSubmit={save} className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-shade-700 bg-white">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview or the API's photo
              <img src={shown} alt="Product photo" className="size-full object-contain" />
            ) : (
              <span className="text-4xl">{form.emoji}</span>
            )}
          </span>
          <div className="space-y-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-brand-600 px-4 text-sm text-white hover:bg-brand-500">
              <ImagePlus className="size-4" />
              {shown ? "Change photo" : "Add photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void pick(event)} />
            </label>
            {shown && (
              <button
                type="button"
                className="block text-xs text-rose-300 underline"
                onClick={() => {
                  if (photo) URL.revokeObjectURL(photo.url);
                  setPhoto(null);
                  setDropPhoto(true);
                }}
              >
                Remove photo
              </button>
            )}
            <p className="text-xs text-shade-500">JPG, PNG or WebP. Without a photo, the icon is shown.</p>
          </div>
        </div>
        <AiWriter
          photo={photo?.file ?? null}
          onWritten={(written) => {
            setForm((old) => ({
              ...old,
              name: written.name,
              brand: written.brand,
              emoji: written.emoji,
              description: written.description,
              categoryId: written.categoryId || old.categoryId,
            }));
            setTyped((old) => ({ ...old, price: old.price || String(written.price || "") }));
            if (written.specs.length) setSpecs(written.specs.join("\n"));
          }}
        />
        <div className="grid grid-cols-[5rem_1fr] gap-2">
          <label className="text-xs text-shade-400">Icon<input className={field} value={form.emoji} onChange={text("emoji")} maxLength={16} required /></label>
          <label className="text-xs text-shade-400">Name<input className={field} value={form.name} onChange={text("name")} minLength={2} maxLength={120} required /></label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-shade-400">Brand (optional)<input className={field} value={form.brand} onChange={text("brand")} maxLength={64} placeholder="Generic" /></label>
          <label className="text-xs text-shade-400">
            Category
            <select className={field} value={form.categoryId} onChange={text("categoryId")}>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.emoji} {category.name}</option>)}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-shade-400">Price<input className={field} inputMode="numeric" value={typed.price} onChange={number("price")} required /></label>
          <label className="text-xs text-shade-400">Old price<input className={field} inputMode="numeric" value={typed.oldPrice} onChange={number("oldPrice")} placeholder="none" /></label>
          <label className="text-xs text-shade-400">
            In stock
            <input className={field} inputMode="numeric" value={form.variants.length ? String(form.variants.reduce((sum, variant) => sum + variant.stock, 0)) : typed.stock} onChange={number("stock")} disabled={form.variants.length > 0} title={form.variants.length ? "The sum of the sizes below" : undefined} />
          </label>
        </div>
        <Variants value={form.variants} onChange={(variants) => setForm((old) => ({ ...old, variants }))} />
        {product?.held && (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            {product.heldReason === "checking" ? "The AI is checking this listing. It goes on sale in a few seconds if all is well." : `Hidden until MsgMart checks it: ${product.heldReason}`}
          </p>
        )}
        <label className="block text-xs text-shade-400">Description<textarea className={cn(field, "h-20 py-2")} value={form.description} onChange={text("description")} maxLength={400} /></label>
        <label className="block text-xs text-shade-400">Features, one per line<textarea className={cn(field, "h-20 py-2")} value={specs} onChange={(event) => setSpecs(event.target.value)} /></label>
        <div role="radiogroup" aria-label="Who can see it" className="grid grid-cols-2 gap-2">
          {[
            { on: true, title: "On sale", text: "Buyers see it and can order" },
            { on: false, title: "Hidden", text: "Only you see it" },
          ].map((choice) => (
            <button
              key={choice.title}
              type="button"
              role="radio"
              aria-checked={form.active === choice.on}
              onClick={() => setForm((old) => ({ ...old, active: choice.on }))}
              className={cn(
                "rounded-2xl border p-3 text-left",
                form.active === choice.on ? (choice.on ? "border-emerald-500/60 bg-emerald-500/10" : "border-amber-500/60 bg-amber-500/10") : "border-shade-700 bg-shade-950/60",
              )}
            >
              <span className="block text-sm font-semibold text-white">{form.active === choice.on ? "● " : "○ "}{choice.title}</span>
              <span className="block text-xs text-shade-400">{choice.text}</span>
            </button>
          ))}
        </div>
        <Message error={error} />
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={onDone}>Back</Button>
          <Button type="submit" className={cn(primary, "flex-1")} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Save</Button>
        </div>
      </form>
    </Card>
  );
}

/** Sizes or colours, each with its own stock. Empty: the product has none. */
function Variants({ value, onChange }: { value: Variant[]; onChange: (value: Variant[]) => void }) {
  const set = (index: number, change: Partial<Variant>) => onChange(value.map((variant, at) => (at === index ? { ...variant, ...change } : variant)));
  return (
    <div className="rounded-2xl border border-shade-700 bg-shade-950/60 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Sizes or colours</p>
        {value.length < 20 && (
          <button type="button" className="text-xs text-brand-300 underline" onClick={() => onChange([...value, { label: "", stock: 1 }])}>
            Add {value.length ? "another" : "a size or colour"}
          </button>
        )}
      </div>
      {value.length === 0 ? (
        <p className="mt-1 text-xs text-shade-500">For clothes, shoes and the like: buyers pick one, and each has its own stock.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {value.map((variant, index) => (
            <div key={index} className="flex items-center gap-2">
              <input className={cn(field, "mt-0 flex-1")} value={variant.label} onChange={(event) => set(index, { label: event.target.value.slice(0, 30) })} placeholder="e.g. M, Black, 42" aria-label="Size or colour" />
              <input className={cn(field, "mt-0 w-20")} inputMode="numeric" value={String(variant.stock)} onChange={(event) => set(index, { stock: Number(event.target.value.replace(/\D/g, "").slice(0, 6)) || 0 })} aria-label={`Stock of ${variant.label || "this one"}`} />
              <button type="button" className="text-xs text-rose-300 underline" onClick={() => onChange(value.filter((_, at) => at !== index))}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Products() {
  const [data, setData] = useState<{ products: SellerProduct[]; categories: StoreCategory[] } | null>(null);
  const [editing, setEditing] = useState<SellerProduct | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  /** Products picked for a deal. */
  const [picked, setPicked] = useState<number[]>([]);
  const [percent, setPercent] = useState("10");
  /** Hours a flash deal lasts; empty for a deal with no end. */
  const [hours, setHours] = useState("");
  const [dealing, setDealing] = useState(false);
  const load = useCallback(() => sellerApi<{ products: SellerProduct[]; categories: StoreCategory[] }>("products").then(setData, (problem: Error) => setError(problem.message)), []);

  /** A percentage off the picked products; 0 puts them back to their usual price. */
  async function deal(off: number) {
    setDealing(true);
    setError("");
    try {
      await sellerApi("discount", { ids: picked, percent: off, ...(off && Number(hours) ? { hours: Number(hours) } : {}) }, "PUT");
      setPicked([]);
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setDealing(false);
    }
  }
  const toggle = (id: number) => setPicked((old) => (old.includes(id) ? old.filter((item) => item !== id) : [...old, id]));
  useEffect(() => void load(), [load]);
  // While the AI checks a listing, the list looks again until it is done.
  const checking = Boolean(data?.products.some((product) => product.held && product.heldReason === "checking"));
  useEffect(() => {
    if (!checking) return;
    const timer = window.setTimeout(() => void load(), 3000);
    return () => window.clearTimeout(timer);
  }, [checking, data, load]);

  async function putOnSale(product: SellerProduct) {
    setError("");
    try {
      const { categoryId, brand, name, price, oldPrice, stock, emoji, description, specs, variants } = product;
      await sellerApi(`products/${product.id}`, { categoryId, brand, name, price, oldPrice: oldPrice ?? 0, stock, emoji, description, specs, variants: variants ?? [], active: true }, "PUT");
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  if (editing && data) return <ProductEditor product={editing === "new" ? null : editing} categories={data.categories} onDone={() => { setEditing(null); void load(); }} />;
  if (importing && data) return <ImportProducts categories={data.categories} onClose={() => setImporting(false)} onDone={() => void load()} />;
  return (
    <Card title="Products" description="What buyers see in your shop. Turn one off to hide it without deleting it.">
      <Message error={error} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button className="rounded-full bg-brand-600 text-white hover:bg-brand-500" onClick={() => setEditing("new")} disabled={!data}><Plus className="size-4" />Add product</Button>
        <Button variant="outline" className="rounded-full" onClick={() => setImporting(true)} disabled={!data}><FileSpreadsheet className="size-4" />Import list</Button>
        {data && data.products.length > 0 && (
          <Button variant="outline" className="rounded-full" onClick={() => setPicked(picked.length === data.products.length ? [] : data.products.map((product) => product.id))}>
            {picked.length === data.products.length ? "Unpick all" : "Pick all"}
          </Button>
        )}
      </div>
      {picked.length > 0 && (
        <div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-brand-500/40 bg-shade-900/95 p-3 text-sm text-shade-100 backdrop-blur">
          <Percent className="size-4 text-brand-300" />
          <span>{picked.length} picked: make a deal of</span>
          <input aria-label="Percent off" className={cn(small, "w-16 text-center")} inputMode="numeric" value={percent} onChange={(event) => setPercent(event.target.value.replace(/\D/g, "").slice(0, 2))} />
          <span>% off for</span>
          <select aria-label="How long" className={small} value={hours} onChange={(event) => setHours(event.target.value)}>
            <option value="">until I end it</option>
            {[2, 6, 12, 24, 48, 72, 168].map((count) => <option key={count} value={count}>{count < 48 ? `${count} hours` : `${count / 24} days`} (flash deal)</option>)}
          </select>
          <Button className="rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={dealing || !(Number(percent) >= 1 && Number(percent) <= 90)} onClick={() => void deal(Number(percent))}>Start deal</Button>
          <Button variant="outline" className="rounded-full" disabled={dealing} onClick={() => void deal(0)}>End deal</Button>
          <p className="w-full text-xs text-shade-400">The usual price shows crossed out and these products appear in your shop&apos;s Today&apos;s deals. A flash deal shows buyers a countdown and ends by itself. Your followers get a notification.</p>
        </div>
      )}
      {!data ? <Loader2 className="size-5 animate-spin text-shade-400" /> : !data.products.length ? (
        <p className="text-sm text-shade-400">No products yet. Add your first one: your shop appears to buyers once it has something on sale.</p>
      ) : (
        <ul className="divide-y divide-shade-800">
          {data.products.map((product) => (
            <li key={product.id} className="flex items-center gap-3 py-2.5">
              <input type="checkbox" aria-label={`Pick ${product.name}`} checked={picked.includes(product.id)} onChange={() => toggle(product.id)} className="size-4 shrink-0" />
              <ProductArt product={product} className="size-12 shrink-0 items-center justify-center rounded-xl text-2xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-white">{product.name}</p>
                <p className="text-xs text-shade-400">
                  {money(product.price)}
                  {product.oldPrice && product.oldPrice > product.price && (
                    <>
                      {" "}<s className="text-shade-500">{money(product.oldPrice)}</s> <span className="text-emerald-300">{Math.round(100 - (product.price / product.oldPrice) * 100)}% off</span>
                    </>
                  )}
                  {" "}· {product.stock ? `${product.stock} in stock` : <span className="text-amber-300">sold out</span>} · {product.sold} sold
                </p>
                {product.dealEndsAt && <p className="text-xs text-brand-300">Flash deal ends {new Date(product.dealEndsAt).toLocaleString()}</p>}
                {product.variants?.length ? <p className="text-xs text-shade-400">{product.variants.map((variant) => `${variant.label}: ${variant.stock}`).join(" · ")}</p> : null}
                {product.held && <p className="text-xs text-amber-300">{product.heldReason === "checking" ? "AI is checking this listing…" : `Held for MsgMart's check: ${product.heldReason}`}</p>}
                {!product.active && <p className="text-xs text-amber-300">Hidden: buyers cannot see it</p>}
              </div>
              {!product.active && (
                <Button className="rounded-full bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => void putOnSale(product)}>
                  Put on sale
                </Button>
              )}
              <Button variant="outline" className="rounded-full" onClick={() => setEditing(product)}>Edit</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Orders() {
  const now = useNow();
  const [orders, setOrders] = useState<SellerOrder[] | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(0);
  /** The order being shipped, with its courier and tracking number. */
  const [shipping, setShipping] = useState<{ id: number; courier: string; trackingNo: string } | null>(null);
  const load = useCallback(() => sellerApi<{ orders: SellerOrder[] }>(`orders${filter ? `?status=${filter}` : ""}`).then(({ orders: rows }) => setOrders(rows), (problem: Error) => setError(problem.message)), [filter]);
  useEffect(() => void load(), [load]);

  /** An order the shop delivers itself: the buyer's 4-digit code is asked for before it is marked delivered. */
  const [delivering, setDelivering] = useState<{ id: number; code: string } | null>(null);
  /** The buyer opened the parcel and the item was wrong or damaged: why, and photos. */
  const [problem, setProblem] = useState<{ id: number; reason: string; photos: string[] } | null>(null);
  async function addProofPhoto(file: File | undefined) {
    if (!file || !problem || problem.photos.length >= 3) return;
    try {
      const image = await toSearchImage(file);
      setProblem((old) => old && { ...old, photos: [...old.photos, image] });
    } catch {
      setError("That photo could not be read. Try again.");
    }
  }
  async function sendProblem() {
    if (!problem) return;
    if (problem.reason.trim().length < 3) return setError("Write what is wrong with the item.");
    if (!problem.photos.length) return setError("Take at least one photo of the problem.");
    setBusy(problem.id);
    setError("");
    try {
      await sellerApi(`orders/${problem.id}/item-problem`, { reason: problem.reason.trim(), images: problem.photos });
      setProblem(null);
      await load();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(0);
    }
  }

  async function move(order: SellerOrder, status: string) {
    if (status === "itemproblem") return setProblem({ id: order.id, reason: "", photos: [] });
    if (status === "delivered" && order.deliveryBy === "shop" && delivering?.id !== order.id) return setDelivering({ id: order.id, code: "" });
    if (status === "delivered" && order.deliveryBy === "shop" && !/^\d{4}$/.test(delivering?.code ?? "")) return setError("Ask the buyer for their 4-digit delivery code.");
    if (status === "cancelled" && !window.confirm(`Cancel order #${order.id}? The buyer is told and the stock goes back.`)) return;
    if (status === "refused" && !window.confirm(`Did the buyer refuse order #${order.id} at the door? It is cancelled, the stock goes back, and refusals count against the buyer's cash on delivery.`)) return;
    // Shipping asks who carries it first.
    if (status === "shipped" && shipping?.id !== order.id) return setShipping({ id: order.id, courier: "TCS", trackingNo: "" });
    setBusy(order.id);
    setError("");
    try {
      await sellerApi(`orders/${order.id}`, { status, ...(status === "shipped" && shipping ? { courier: shipping.courier, trackingNo: shipping.trackingNo.trim() } : {}), ...(status === "delivered" && delivering ? { code: delivering.code } : {}) }, "PUT");
      setShipping(null);
      setDelivering(null);
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(0);
    }
  }

  return (
    <Card title="Orders" description="Pack, ship and deliver. The buyer gets a notification at each step.">
      <select aria-label="Show orders" className={cn(small, "mb-3")} value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="">All orders</option>
        {Object.entries(STATUS_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <Message error={error} />
      {!orders ? <Loader2 className="size-5 animate-spin text-shade-400" /> : !orders.length ? <p className="text-sm text-shade-400">No orders here yet.</p> : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li key={order.id} className="rounded-2xl border border-shade-800 bg-shade-950/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">Order #{order.id}</p>
                <span className="rounded-full bg-shade-800 px-2 py-0.5 text-xs text-shade-200">{STATUS_LABEL[order.status] ?? order.status}</span>
              </div>
              <p className="mt-1 text-xs text-shade-400">{new Date(order.createdAt).toLocaleString()} · {money(order.total)} {order.paymentMethod === "card" ? (order.paid ? "paid by card" : "waiting for the buyer's card payment") : order.advance ? (order.paid ? `cash on delivery, ${money(order.advance)} advance paid` : `cash on delivery, waiting for the ${money(order.advance)} advance`) : "cash on delivery"}</p>
              {order.paymentMethod !== "card" && !!order.advance && order.paid && <p className="mt-1 text-xs text-emerald-300">Collect {money(order.total - order.advance - (order.cardFee ?? 0))} in cash. The advance is with MsgMart and comes to you with your earnings.</p>}
              {order.deliveryBy === "pickup" && <p className="mt-1 text-xs font-semibold text-brand-200">The buyer picks this up from your shop. Pack it, then mark it delivered when they collect it.</p>}
              {order.slotFrom && order.slotTo && <p className="mt-1 text-xs text-sky-300">Deliver between {when(order.slotFrom)} and {new Date(order.slotTo).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.</p>}
              {order.holdUntil && new Date(order.holdUntil).getTime() > now && <p className="mt-1 text-xs text-amber-300">Placed while your shop was closed. It waits for your opening ({when(order.holdUntil)}); no rider is sent before then.</p>}
              {order.paymentMethod === "card" && order.paid && <p className="mt-1 text-xs font-semibold text-emerald-300">Already paid to MsgMart: do not collect cash. MsgMart sends you the money after the month.</p>}
              {order.deliveryBy === "pickup" ? (!!order.serviceFee && <p className="mt-1 text-xs text-shade-400">Of what the buyer pays you at the counter, {money(order.serviceFee)} is MsgMart&apos;s service charge: it is added to what you owe once the order is delivered.</p>) : order.deliveryBy === "msgmart" ? <p className="mt-1 text-xs text-brand-300">MsgMart delivers this order: pack it and MsgMart picks it up.</p> : !!order.serviceFee && <p className="mt-1 text-xs text-shade-400">You deliver this order. Of what the buyer pays, {money(order.serviceFee)} is MsgMart&apos;s delivery charge: it is added to what you owe once the order is delivered.</p>}
              <ul className="mt-2 text-sm text-shade-200">
                {order.lines.map((line, index) => <li key={index}>{line.qty} × {line.emoji} {line.name}{line.variant ? <span className="text-brand-300"> ({line.variant})</span> : null}</li>)}
              </ul>
              {order.status === "shipped" && order.deliveryBy !== "pickup" && (
                <div className="mt-2 space-y-1">
                  <RiderTrack orderId={order.id} forShop />
                  {order.deliveryBy === "shop" && <ShareDelivery orderId={order.id} />}
                </div>
              )}
              {order.courier && <p className="mt-1 text-xs text-shade-300">Sent with {order.courier}{order.trackingNo ? `, tracking ${order.trackingNo}` : ""}</p>}
              {shipping?.id === order.id && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-500/40 p-2">
                  <select aria-label="Courier" className={small} value={shipping.courier} onChange={(event) => setShipping({ ...shipping, courier: event.target.value })}>
                    {COURIERS.map((courier) => <option key={courier}>{courier}</option>)}
                  </select>
                  <input aria-label="Tracking number" className={cn(small, "w-44")} placeholder="Tracking number" value={shipping.trackingNo} onChange={(event) => setShipping({ ...shipping, trackingNo: event.target.value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 40) })} />
                  <Button className="rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={busy === order.id} onClick={() => void move(order, "shipped")}>Ship it</Button>
                  <button type="button" className="text-xs text-shade-400 underline" onClick={() => setShipping(null)}>Not now</button>
                  <p className="w-full text-xs text-shade-500">The buyer sees the courier and can track the parcel from their order.</p>
                </div>
              )}
              <p className="mt-2 text-xs text-shade-300">{order.deliveryBy === "pickup" ? `Buyer: ${order.customerName}, ${order.contact}` : `Ship to: ${order.customerName}, ${order.contact}, ${order.address}, ${order.city}`}</p>
              {/* Packing on camera is optional: a video the seller makes now can settle a dispute later. */}
              {order.packingAt ? (
                <p className="mt-2 flex flex-wrap items-center gap-1 text-xs text-emerald-300">
                  <BadgeCheck className="size-3.5" /> Packing video saved · code <span className="font-mono">{order.packingTag}</span>
                  <a className="text-brand-300 underline" href="#" onClick={(event) => { event.preventDefault(); void openVideo(`/api/seller/orders/${order.id}/packing-video`); }}>Watch</a>
                </p>
              ) : order.status !== "delivered" && order.status !== "cancelled" && (
                <div className="mt-2">
                  <VideoRecorder
                    label="Record packing video (optional)"
                    who="Packing"
                    hint="Not required. Film the items going into the parcel: it protects you if the buyer says something was missing."
                    getTag={async () => (await sellerApi<{ tag: string }>(`orders/${order.id}/video-tag`, {})).tag}
                    upload={async (video, type, code, onProgress) => {
                      await uploadVideo(`/api/seller/orders/${order.id}/packing-video`, video, type, code, onProgress);
                      void load();
                    }}
                  />
                </div>
              )}
              {order.returnState && <p className="mt-1 text-xs text-amber-300">Problem report: {order.returnState}</p>}
              {order.unboxingAt && <a className="mt-1 inline-block text-xs text-brand-300 underline" href="#" onClick={(event) => { event.preventDefault(); void openVideo(`/api/seller/orders/${order.id}/unboxing`); }}>Watch the buyer&apos;s parcel video</a>}
              {delivering?.id === order.id && (
                <div className="mt-3 space-y-2 rounded-xl border border-emerald-500/40 p-3">
                  <label className="block text-xs text-shade-300">Delivery code: the buyer shows 4 digits in their MsgMart order. Ask for it only when the parcel is in their hands.</label>
                  <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-center text-lg tracking-[0.5em] text-white" inputMode="numeric" maxLength={4} value={delivering.code} onChange={(event) => setDelivering({ id: order.id, code: event.target.value.replace(/\D/g, "") })} aria-label="Buyer's delivery code" />
                  <Button variant="outline" className="rounded-full" onClick={() => setDelivering(null)}>Back</Button>
                </div>
              )}
              {problem?.id === order.id && (
                <div className="mt-3 space-y-2 rounded-xl border border-rose-500/40 p-3">
                  <label className="block text-xs text-shade-300">What is wrong with the item? The buyer opened the parcel in front of you.</label>
                  <input className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-sm text-white" maxLength={200} value={problem.reason} onChange={(event) => setProblem({ ...problem, reason: event.target.value })} aria-label="What is wrong with the item" />
                  <div className="flex flex-wrap gap-2">
                    {problem.photos.map((photo, n) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={n} src={photo} alt={`Problem photo ${n + 1}`} className="size-16 rounded-lg object-cover" />
                    ))}
                    {problem.photos.length < 3 && (
                      <label className="flex size-16 cursor-pointer items-center justify-center rounded-lg border border-dashed border-shade-600 text-center text-[11px] text-shade-300">
                        + Photo
                        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => { void addProofPhoto(event.target.files?.[0]); event.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1 rounded-full bg-rose-600 text-white hover:bg-rose-500" disabled={busy === order.id} onClick={() => void sendProblem()}>{busy === order.id ? "Saving…" : "Cancel the order"}</Button>
                    <Button variant="outline" className="rounded-full" disabled={busy === order.id} onClick={() => setProblem(null)}>Back</Button>
                  </div>
                  <p className="text-[11px] text-shade-500">The order is cancelled and the stock goes back. This does not count against the buyer. MsgMart staff see your photos.</p>
                </div>
              )}
              {!!order.next.length && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {order.next.filter((status) => status === "cancelled" || (order.paymentMethod !== "card" && !order.advance) || order.paid).map((status) => (
                    <Button key={status} variant={status === "cancelled" || status === "refused" || status === "itemproblem" ? "outline" : "default"} className={cn("rounded-full", status === "cancelled" || status === "refused" || status === "itemproblem" ? "text-rose-300" : "bg-brand-600 text-white hover:bg-brand-500")} disabled={busy === order.id} onClick={() => void move(order, status)}>
                      {NEXT_LABEL[status] ?? status}
                    </Button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** The video comes with the seller's sign-in, so it is fetched, not linked. */
async function openVideo(path: string) {
  const response = await apiFetch(path, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  if (!response.ok) return window.alert("The video could not be opened.");
  window.open(URL.createObjectURL(await response.blob()), "_blank", "noopener");
}

const AI_CHECKER = "AI video check";
const AI_LABEL: Record<string, string> = { passed: "looks like a real parcel, waiting for you", rejected: "rejected as junk", failed: "could not check, please watch it" };
const REASONS: Record<string, string> = { wrong: "Wrong item", broken: "Broken or damaged", missing: "Something missing", other: "Other", unreceived: "Buyer says it never arrived" };

function Returns() {
  const [rows, setRows] = useState<SellerReturn[] | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const load = useCallback(() => sellerApi<{ returns: SellerReturn[] }>("returns").then(({ returns }) => setRows(returns), (problem: Error) => setError(problem.message)), []);
  useEffect(() => void load(), [load]);

  async function decide(row: SellerReturn, state: "approved" | "rejected") {
    setError("");
    try {
      await sellerApi(`returns/${row.id}`, { state, reply: replies[row.id]?.trim() || (state === "approved" ? "Sorry about that. We will send a replacement or refund." : "We checked your video and could not find a problem.") }, "PUT");
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  async function checkNow() {
    setChecking(true);
    setError("");
    try {
      await sellerApi("returns/check", {});
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Card title="Problem reports" description="Buyers report a problem with a video of opening the parcel. Every hour the AI watches new videos: junk videos (a blank screen, no parcel) are rejected, the rest wait for you. You can overrule the AI.">
      <Button variant="outline" className="mb-3 rounded-full" disabled={checking} onClick={() => void checkNow()}>
        {checking ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        Check videos with AI now
      </Button>
      <Message error={error} />
      {!rows ? <Loader2 className="size-5 animate-spin text-shade-400" /> : !rows.length ? <p className="text-sm text-shade-400">No reports. Good going.</p> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-shade-800 bg-shade-950/50 p-3 text-sm">
              <p className="font-semibold text-white">Order #{row.orderId} · {REASONS[row.reason] ?? row.reason}</p>
              {row.note && <p className="mt-1 text-shade-300">“{row.note}”</p>}
              {row.aiCheck && (
                <p className={cn("mt-2 rounded-xl px-2 py-1 text-xs", row.aiCheck === "rejected" ? "bg-rose-500/10 text-rose-200" : row.aiCheck === "passed" ? "bg-emerald-500/10 text-emerald-200" : "bg-shade-800 text-shade-300")}>
                  <Sparkles className="mr-1 inline size-3" />
                  AI video check: {AI_LABEL[row.aiCheck] ?? row.aiCheck}{row.aiNote && `: ${row.aiNote}`}
                </p>
              )}
              {row.reason === "unreceived" ? <p className="mt-1 text-xs text-shade-400">The buyer says it never arrived, so there is no opening video.</p> : <button type="button" className="mt-1 text-xs text-brand-300 underline" onClick={() => void openVideo(`/api/seller/orders/${row.orderId}/unboxing`)}>Watch the parcel video</button>}
              {row.state === "open" || row.decidedBy === AI_CHECKER ? (
                <div className="mt-2 space-y-2">
                  <input className={field} placeholder="Reply to the buyer (optional)" maxLength={300} value={replies[row.id] ?? ""} onChange={(event) => setReplies((old) => ({ ...old, [row.id]: event.target.value }))} />
                  {row.decidedBy === AI_CHECKER && <p className="text-xs text-rose-200">The AI rejected this video as junk. If the video is real, approve or reject it yourself.</p>}
                  <div className="flex gap-2">
                    <Button className="flex-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => void decide(row, "approved")}>{row.decidedBy === AI_CHECKER ? "Approve anyway" : "Approve"}</Button>
                    <Button variant="outline" className="flex-1 rounded-full text-rose-300" onClick={() => void decide(row, "rejected")}>Reject</Button>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-shade-400">{row.state === "approved" ? "Approved" : "Rejected"} by {row.decidedBy}: {row.reply}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Home({ stats, onTab }: { stats: SellerStats | null; onTab: (tab: Tab) => void }) {
  if (!stats) return <Loader2 className="size-5 animate-spin text-shade-400" />;
  const tiles: Array<{ label: string; value: string | number; tab?: Tab; warn?: boolean }> = [
    { label: "To pack or ship", value: stats.toShip, tab: "orders", warn: stats.toShip > 0 },
    { label: "Open problem reports", value: stats.openReturns, tab: "returns", warn: stats.openReturns > 0 },
    { label: "Orders this week", value: stats.ordersThisWeek, tab: "orders" },
    { label: "All orders", value: stats.orders, tab: "orders" },
    { label: "Sales", value: money(stats.sales) },
    { label: "Products", value: stats.products, tab: "products" },
    { label: "On a deal", value: stats.onDiscount, tab: "products" },
    { label: "Unread messages", value: stats.unreadMessages ?? 0, tab: "messages", warn: (stats.unreadMessages ?? 0) > 0 },
    { label: "Followers", value: stats.followers ?? 0 },
    ...(stats.money ? [{ label: "Owed to MsgMart", value: money(Math.max(0, stats.money.owed)), tab: "money" as Tab, warn: stats.money.owed > 0 }] : []),
  ];
  const most = Math.max(1, ...stats.days.map((day) => day.sales));
  return (
    <>
      {!stats.shop.active && (
        <p role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
          MsgMart closed your shop{stats.shop.closedReason ? `: ${stats.shop.closedReason}` : "."} {stats.shop.blockedForDues && <button type="button" onClick={() => onTab("money")} className="ml-1 underline">Pay now</button>} Buyers cannot order from it until it is opened again.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <button key={tile.label} type="button" disabled={!tile.tab} onClick={() => tile.tab && onTab(tile.tab)} className={cn("rounded-3xl border bg-shade-900/70 p-4 text-left", tile.warn ? "border-amber-500/40" : "border-shade-800")}>
            <p className="text-xs text-shade-400">{tile.label}</p>
            <p className={cn("mt-1 text-xl font-semibold", tile.warn ? "text-amber-200" : "text-white")}>{tile.value}</p>
          </button>
        ))}
      </div>
      {!stats.onSale && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
          <span className="min-w-0 flex-1">{stats.products > 0 ? "Buyers cannot see your shop yet: none of your products is on sale. Put one on sale and your shop shows up in their chat lists." : "Buyers cannot see your shop yet: it has no products. Add your first product and your shop shows up in their chat lists."}</span>
          <Button className="rounded-full bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => onTab("products")}>{stats.products > 0 ? "Go to products" : "Add a product"}</Button>
        </div>
      )}
      <MoneyBoard shop={stats.shop} onSetup={() => onTab("shop")} />
      <OpenSwitch />
      <ShareShop shop={stats.shop} />
      <Score />
      <Card title="Last 7 days">
        <div className="flex h-28 items-end gap-2">
          {stats.days.map((day) => (
            <div key={day.day} className="flex flex-1 flex-col items-center gap-1" title={`${day.day}: ${day.orders} orders, ${money(day.sales)}`}>
              <span className="text-[10px] text-shade-400">{day.orders || ""}</span>
              <span className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(2, (day.sales / most) * 80)}px` }} />
              <span className="text-[10px] text-shade-500">{new Date(`${day.day}T00:00`).toLocaleDateString("en-US", { weekday: "short" })}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-shade-500">Bars are sales; the number on top is orders.</p>
      </Card>
      {stats.lowStock.length > 0 && (
        <Card icon={AlertTriangle} title="Running low" description="Add stock before these sell out.">
          <ul className="space-y-1 text-sm">
            {stats.lowStock.map((product) => (
              <li key={product.id} className="flex justify-between text-shade-200">
                <span className="truncate">{product.name}</span>
                <span className={product.stock ? "text-amber-300" : "text-rose-300"}>{product.stock ? `${product.stock} left` : "sold out"}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Tips />
      <Wishes />
      <Card icon={TicketPercent} title="Bring buyers in" description="Coupons and deals show in your shop's offer box, and the assistant tells buyers about them.">
        <div className="flex flex-wrap gap-2">
          <Button className="rounded-full bg-brand-600 text-white hover:bg-brand-500" onClick={() => onTab("coupons")}>Make a coupon</Button>
          <Button variant="outline" className="rounded-full" onClick={() => onTab("products")}>Start a deal</Button>
          <Button variant="outline" className="rounded-full" onClick={() => onTab("look")}>Change the shop look</Button>
        </div>
      </Card>
      {!stats.products && (
        <Card icon={Package} title="Add your first product" description="Your shop appears as its own chat in buyers' chat lists as soon as it has something on sale.">
          <Button className="rounded-full bg-brand-600 text-white hover:bg-brand-500" onClick={() => onTab("products")}>Add a product</Button>
        </Card>
      )}
      <p className="text-xs text-shade-500">
        Your shop shows as its own chat in every buyer&apos;s chat list, just like MsgMart Store. Buyers pay cash on delivery or by card; you pack, ship and deliver each order yourself.
      </p>
    </>
  );
}

function Console() {
  const [shop, setShop] = useState<Shop | null | undefined>(undefined);
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    sellerApi<{ shop: Shop | null }>("shop").then(({ shop: mine }) => setShop(mine), (problem: Error) => setError(problem.message));
  }, []);
  useEffect(() => {
    // Also on the other pages: the buttons below show how many orders and messages wait.
    if (shop) sellerApi<SellerStats>("stats").then(setStats, (problem: Error) => setError(problem.message));
  }, [shop, tab]);
  /** After reading messages: the tab's unread badge follows. */
  const refreshStats = useCallback(() => void sellerApi<SellerStats>("stats").then(setStats, () => undefined), []);

  if (error && shop === undefined) return <Message error={error} />;
  if (shop === undefined) return <Loader2 className="mx-auto size-6 animate-spin text-shade-400" />;
  if (!shop) {
    return (
      <Card icon={Store} title="Open your own shop" description="Sell on MsgMart with your own shop: your products, your orders, your console. Buyers pay cash on delivery or by card.">
        <ShopForm shop={null} onSaved={setShop} />
      </Card>
    );
  }
  const unread = stats?.unreadMessages ?? 0;
  const badges: Partial<Record<Tab, number>> = { orders: stats?.toShip ?? 0, messages: unread, returns: stats?.openReturns ?? 0, money: stats?.money && stats.money.owed > 0 ? 1 : 0 };
  const inMore = MORE.some((item) => item.id === tab);
  const go = (next: Tab) => {
    setTab(next);
    setMore(false);
    window.scrollTo({ top: 0 });
  };
  return (
    <>
      <div className="flex items-center gap-3 rounded-3xl border border-shade-800 bg-shade-900/70 p-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-500/15 text-2xl">{shop.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-white">{shop.name}</p>
          <p className="truncate text-xs text-shade-400">{shop.verified && <span className="text-sky-300">✔ Verified · </span>}{shop.active ? <span className="text-emerald-300">Open</span> : <span className="text-rose-300">Closed by MsgMart</span>}{shop.city && ` · ${shop.city}`}</p>
        </div>
      </div>
      {tab === "home" && <h2 className="px-1 text-lg font-semibold text-white">{TITLE[tab]}</h2>}
      {tab === "home" && <Home stats={stats} onTab={go} />}
      {tab === "messages" && <Messages onRead={refreshStats} />}
      {tab === "products" && <Products />}
      {tab === "reels" && <Reels />}
      {tab === "orders" && <Orders />}
      {tab === "returns" && <Returns />}
      {tab === "coupons" && <Coupons />}
      {tab === "look" && <Look shop={shop} onSaved={setShop} />}
      {tab === "reviews" && <Reviews />}
      {tab === "money" && <><MoneyBoard shop={shop} onSetup={() => go("shop")} /><Settle onPaid={refreshStats} /><Money /></>}
      {tab === "shop" && (
        <Card title="Shop details">
          <ShopForm shop={shop} onSaved={setShop} />
        </Card>
      )}
      {tab === "shop" && <PayoutAccount key={shop?.id ?? 0} shop={shop} />}
      {/* Room for the bar below, so nothing is hidden behind it. */}
      <div aria-hidden="true" className="h-24" />

      <nav aria-label="Seller console" className="fixed inset-x-0 bottom-0 z-40 border-t border-shade-800 bg-shade-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <ul className="mx-auto flex max-w-2xl items-stretch justify-around px-1">
          {MAIN.map((item) => (
            <li key={item.id} className="flex-1">
              <button type="button" aria-current={tab === item.id ? "page" : undefined} onClick={() => go(item.id)} className={cn("relative flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-medium", tab === item.id ? "text-brand-300" : "text-shade-400")}>
                <span className="relative">
                  <item.icon className="size-5" />
                  {!!badges[item.id] && <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] leading-4 text-white">{badges[item.id]}</span>}
                </span>
                {item.label}
              </button>
            </li>
          ))}
          <li className="flex-1">
            <button type="button" aria-haspopup="dialog" aria-current={inMore ? "page" : undefined} onClick={() => setMore(true)} className={cn("relative flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-medium", inMore ? "text-brand-300" : "text-shade-400")}>
              <span className="relative">
                <Ellipsis className="size-5" />
                {(badges.returns || badges.money) ? <span className="absolute -top-0.5 -right-1.5 size-2 rounded-full bg-rose-500" /> : null}
              </span>
              {inMore ? TITLE[tab] : "More"}
            </button>
          </li>
        </ul>
      </nav>

      {more && (
        <div role="dialog" aria-modal="true" aria-label="More" className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={() => setMore(false)} onKeyDown={(event) => event.key === "Escape" && setMore(false)}>
          <div className="mx-auto w-full max-w-2xl rounded-t-3xl border border-b-0 border-shade-800 bg-shade-950 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center">
              <h2 className="flex-1 text-base font-semibold text-white">More</h2>
              <button type="button" autoFocus onClick={() => setMore(false)} aria-label="Close" className="flex size-9 items-center justify-center rounded-full text-shade-300 hover:bg-shade-800"><X className="size-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MORE.map((item) => (
                <button key={item.id} type="button" onClick={() => go(item.id)} className={cn("relative flex items-start gap-3 rounded-2xl border p-3 text-left", tab === item.id ? "border-brand-400 bg-brand-500/15" : "border-shade-800 bg-shade-900/70")}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300"><item.icon className="size-5" /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-white">{item.label}</span>
                    <span className="block text-[11px] leading-snug text-shade-400">{item.about}</span>
                  </span>
                  {!!badges[item.id] && <span className="absolute top-2 right-2 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] leading-4 text-white">{item.id === "money" ? "!" : badges[item.id]}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function SellerPage() {
  return (
    <PageShell title="My shop" subtitle="Your seller console" icon={Store} actions={<Link href="/chats" className="text-xs text-brand-300">Back to MsgMart</Link>}>
      <SignInGate icon={Store} title="Sign in to open your shop">
        <Console />
      </SignInGate>
    </PageShell>
  );
}
