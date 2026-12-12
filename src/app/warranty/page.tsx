"use client";

import { getCountry } from "@/lib/country";
import { useEffect, useState } from "react";
import { ImagePlus, ReceiptText, ShieldCheck, Trash2 } from "lucide-react";
import { Card, EmptyState, PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteFile, keepFile, readFile } from "@/lib/e2ee/media";
import { useSyncedList } from "@/hooks/use-synced-list";
import { toSearchImage } from "@/lib/photo";
import { getAccessToken, useSession, userKeyOf } from "@/lib/session";
import { cn } from "@/lib/utils";
import { ReceiptPhoto } from "./ReceiptPhoto";
import { daysLeft, expiresOn, NO_WARRANTIES, receiptKey, REMIND_DAYS, uploadReceipt, type Warranty } from "@/lib/warranty";

const field = "h-10 border-shade-700 bg-shade-950/60 text-sm text-white placeholder:text-shade-500";
const EMPTY = { name: "", seller: "", price: "", boughtOn: "", months: "12" };
// The most the account keeps.
const MAX_WARRANTIES = 200;
const MAX_PRICE = 10_000_000_000;

export default function WarrantyPage() {
  const session = useSession();
  const userKey = userKeyOf(session);
  const signedIn = Boolean(session?.accessToken);
  const { items, setItems, state, error: refused, retry } = useSyncedList<Warranty>("warranties", NO_WARRANTIES);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [error, setError] = useState("");

  // Set after mounting: the server does not know the local date.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((prev) => ({ ...prev, boughtOn: new Date().toLocaleDateString("en-CA") }));
  }, []);

  // Photos that are still only on this device go to the account.
  const waiting = signedIn ? items.filter((item) => item.hasReceipt && !item.receiptUrl).map((item) => item.id).join() : "";
  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    void (async () => {
      for (const id of waiting.split(",")) {
        try {
          const blob = await readFile(userKey, receiptKey(id));
          if (!blob || stopped) continue;
          const url = await uploadReceipt(await toSearchImage(blob), getAccessToken());
          if (!stopped) setItems((prev) => prev.map((item) => (item.id === id ? { ...item, receiptUrl: url } : item)));
        } catch {
          // Tried again the next time this page opens.
        }
      }
    })();
    return () => {
      stopped = true;
    };
  }, [waiting, userKey, setItems]);

  const months = Math.min(120, Math.floor(Number(form.months)) || 0);
  const price = Number(form.price) || 0;
  const problem =
    items.length >= MAX_WARRANTIES
      ? `You can keep up to ${MAX_WARRANTIES} warranties. Delete one to add another.`
      : price < 0 || price > MAX_PRICE
        ? `Enter a price from 0 to ${MAX_PRICE.toLocaleString("en-US")}.`
        : "";
  const ready = Boolean(!problem && form.name.trim() && /^\d{4}-\d{2}-\d{2}$/.test(form.boughtOn) && months > 0);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const id = crypto.randomUUID();
    setError("");
    setBusy(true);
    let receiptUrl: string | undefined;
    try {
      if (receipt) {
        const image = await toSearchImage(receipt);
        await keepFile(userKey, receiptKey(id), await (await fetch(image)).blob());
        // If this fails the photo stays here and is sent later.
        if (signedIn) receiptUrl = await uploadReceipt(image, getAccessToken()).catch(() => undefined);
      }
    } catch {
      setError("The receipt photo could not be saved.");
      return;
    } finally {
      setBusy(false);
    }
    setItems((prev) => [...prev, { id, name: form.name.trim(), seller: form.seller.trim(), price, boughtOn: form.boughtOn, months, hasReceipt: Boolean(receipt), receiptUrl }]);
    setForm({ ...EMPTY, boughtOn: form.boughtOn });
    setReceipt(null);
  }

  async function showReceipt(item: Warranty) {
    const blob = await readFile(userKey, receiptKey(item.id));
    if (!blob) return setError("The receipt is not on this device.");
    window.open(URL.createObjectURL(blob), "_blank", "noopener");
  }

  function remove(item: Warranty) {
    if (!window.confirm(`Delete the warranty for ${item.name}?`)) return;
    setItems((prev) => prev.filter((other) => other.id !== item.id));
    void deleteFile(userKey, receiptKey(item.id)).catch(() => undefined);
  }

  const sorted = [...items].sort((a, b) => expiresOn(a).getTime() - expiresOn(b).getTime());

  return (
    <PageShell title="Warranty locker" subtitle={state === "local" ? "Sign in to keep these on your account" : "Receipts and dates, saved to your account"} icon={ShieldCheck}>
      <Card icon={ReceiptText} title="Add a purchase">
        <form onSubmit={add} className="space-y-2.5">
          <Input value={form.name} maxLength={120} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="What did you buy?" aria-label="Product" className={field} />
          <div className="grid grid-cols-2 gap-2.5">
            <Input value={form.seller} maxLength={60} onChange={(event) => setForm({ ...form, seller: event.target.value })} placeholder="Shop" aria-label="Shop" className={field} />
            <Input type="number" min={0} max={MAX_PRICE} step="any" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder={`Price (${getCountry().currency})`} aria-label="Price" className={field} />
            <label className="text-xs text-shade-400">Bought on<Input type="date" max="9999-12-31" value={form.boughtOn} onChange={(event) => setForm({ ...form, boughtOn: event.target.value })} className={field} /></label>
            <label className="text-xs text-shade-400">Warranty (months)<Input type="number" min={1} max={120} value={form.months} onChange={(event) => setForm({ ...form, months: event.target.value })} className={field} /></label>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-brand-300">
            <ImagePlus className="size-4" /> {receipt ? receipt.name : "Add receipt photo"}
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => setReceipt(event.target.files?.[0] ?? null)} />
          </label>
          <Button type="submit" disabled={!ready || busy} className="h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">{busy ? "Saving..." : "Save"}</Button>
          {(problem || error) && <p role="alert" className="text-xs text-rose-300">{problem || error}</p>}
        </form>
      </Card>

      {state === "failed" && (
        <p role="alert" className="text-center text-xs text-amber-300">
          Not saved to your account yet. {refused && `${refused} `}<button type="button" onClick={retry} className="underline">Try again</button>
        </p>
      )}

      {sorted.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="Nothing saved yet" text={`You are reminded ${REMIND_DAYS} days before a warranty ends.`} />
      ) : (
        sorted.map((item) => {
          const left = daysLeft(item);
          return (
            <Card key={item.id} title={item.name} description={[item.seller, item.price ? `${getCountry().currency} ${item.price.toLocaleString()}` : "", `bought ${item.boughtOn}`].filter(Boolean).join(" · ")}>
              <div className="flex items-center gap-3 text-sm">
                <span className={cn(left < 0 ? "text-shade-500" : left <= REMIND_DAYS ? "text-amber-300" : "text-emerald-300")}>
                  {left < 0 ? "Warranty ended" : left === 0 ? "Ends today" : `${left} days left`} · {expiresOn(item).toLocaleDateString("en-US", { dateStyle: "medium" })}
                </span>
                {item.receiptUrl ? (
                  <ReceiptPhoto url={item.receiptUrl} name={item.name} />
                ) : (
                  item.hasReceipt && <button type="button" onClick={() => void showReceipt(item)} className="ml-auto text-brand-300 hover:underline">Receipt</button>
                )}
                <button type="button" onClick={() => remove(item)} aria-label={`Delete ${item.name}`} className={cn("text-shade-500 hover:text-rose-300", !item.hasReceipt && "ml-auto")}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </Card>
          );
        })
      )}
    </PageShell>
  );
}
