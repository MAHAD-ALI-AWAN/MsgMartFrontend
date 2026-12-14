"use client";

// Adds many products at once from a spreadsheet or a photo of a list. The AI reads the list;
// the seller checks and fixes every product before anything is added.
import { useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, FileSpreadsheet, Image as ImageIcon, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/PageShell";
import { Message, small } from "@/components/seller/ui";
import { money } from "@/components/ToolFields";
import { readPhoto, readRows, readTables, type ImportDraft, type ImportResult } from "@/lib/product-import";
import { sellerApi, type StoreCategory } from "@/lib/seller";
import { cn } from "@/lib/utils";

interface Row extends ImportDraft {
  key: number;
  picked: boolean;
  priceText: string;
  oldText: string;
  stockText: string;
}

const SAVE_CHUNK = 20;
const digits = (value: string) => value.replace(/\D/g, "").slice(0, 8);

/** What still stops a row from being added; empty when it is ready. */
function problems(row: Row, defaultStock: string): string[] {
  const list: string[] = [];
  if (row.name.trim().length < 2) list.push("Write the name");
  if (!(Number(row.priceText) >= 1)) list.push("Write the price");
  if (!row.categoryId) list.push("Choose a category");
  if (row.stockText === "" && row.variants.length === 0 && defaultStock === "") list.push("Write the stock");
  return list;
}

export function ImportProducts({ categories, onClose, onDone }: { categories: StoreCategory[]; onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState<"pick" | "reading" | "review" | "saving" | "done">("pick");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [failed, setFailed] = useState(0);
  const [fromPhoto, setFromPhoto] = useState(false);
  const [defaultStock, setDefaultStock] = useState("1");
  const [result, setResult] = useState<ImportResult>({ added: [], skipped: [] });
  const [noStockCount, setNoStockCount] = useState(0);
  const sheetInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  /** Adds every product that is complete, straight away. The rest wait for the seller to fix them. */
  async function show(drafts: ImportDraft[], lost: number, photo: boolean) {
    setFailed(lost);
    setFromPhoto(photo);
    if (!drafts.length) {
      setError("No products were found in it. Check that the file or photo is your product list, then try again.");
      setStep("pick");
      return;
    }
    const all: Row[] = drafts.map((draft, key) => ({ ...draft, key, picked: false, priceText: draft.price ? String(draft.price) : "", oldText: draft.oldPrice ? String(draft.oldPrice) : "", stockText: draft.stock === null ? "" : String(draft.stock) }));
    const ready = all.filter((row) => !row.duplicate && problems(row, defaultStock).length === 0);
    // Ones already in the shop are not offered again.
    const left = all.filter((row) => !ready.includes(row) && !row.duplicate).map((row) => ({ ...row, picked: false }));
    setRows(left);
    await save(ready, all.filter((row) => row.duplicate).map((row) => row.name), ready.filter((row) => row.stockText === "" && row.variants.length === 0).length);
  }

  async function fromSheet(file: File) {
    setError("");
    setStep("reading");
    try {
      const parts = await readTables(file);
      setProgress("Reading your list…");
      const { drafts, failed: lost } = await readRows(parts, (done, total) => setProgress(`Read ${done} of ${total} rows…`));
      await show(drafts, lost, false);
    } catch (problem) {
      setError((problem as Error).message);
      setStep("pick");
    }
  }

  async function fromImage(file: File) {
    setError("");
    setStep("reading");
    setProgress("Reading the photo…");
    try {
      const { drafts } = await readPhoto(file);
      await show(drafts, 0, true);
    } catch (problem) {
      setError((problem as Error).message);
      setStep("pick");
    }
  }

  const change = (key: number, patch: Partial<Row>) => setRows((list) => list.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const ready = rows.filter((row) => row.picked && problems(row, defaultStock).length === 0);
  const blocked = rows.filter((row) => row.picked && problems(row, defaultStock).length > 0);

  async function save(list: Row[], already: string[] = [], noStock = 0) {
    setError("");
    setStep("saving");
    const all: ImportResult = { added: [], skipped: already.map((name) => ({ name, reason: "Already in your shop" })) };
    const products = list.map((row) => ({
      categoryId: row.categoryId,
      brand: row.brand.trim() || "Generic",
      name: row.name.trim(),
      price: Number(row.priceText),
      oldPrice: Number(row.oldText) > Number(row.priceText) ? Number(row.oldText) : 0,
      stock: row.stockText === "" ? Number(defaultStock) : Number(row.stockText),
      emoji: row.emoji || "📦",
      description: row.description,
      specs: row.specs,
      active: true,
      variants: row.variants,
    }));
    for (let at = 0; at < products.length; at += SAVE_CHUNK) {
      const chunk = products.slice(at, at + SAVE_CHUNK);
      setProgress(`Adding ${Math.min(at + SAVE_CHUNK, products.length)} of ${products.length}…`);
      try {
        const part = await sellerApi<ImportResult>("import/save", { products: chunk });
        all.added.push(...part.added);
        all.skipped.push(...part.skipped);
      } catch (problem) {
        all.skipped.push(...chunk.map((item) => ({ name: item.name, reason: (problem as Error).message })));
      }
    }
    // Rows that went in are done; any that failed stay to be fixed.
    const added = new Set(all.added.map((item) => item.name.toLowerCase()));
    setRows((current) => current.filter((row) => !added.has(row.name.trim().toLowerCase())));
    setResult(all);
    setNoStockCount(noStock);
    setStep("done");
    if (all.added.length) onDone();
  }

  if (step === "done") {
    const fixable = rows.length;
    return (
      <Card title="Your list is uploaded">
        <div className="space-y-3 text-sm">
          <p className="flex items-center gap-2 text-emerald-300"><CheckCircle2 className="size-5" />{result.added.length} product{result.added.length === 1 ? "" : "s"} added to your shop.</p>
          {result.added.length > 0 && (
            <ul className="max-h-48 list-disc space-y-0.5 overflow-y-auto pl-5 text-shade-200">{result.added.map((item) => <li key={item.id}>{item.name}</li>)}</ul>
          )}
          {result.added.length > 0 && <p className="text-shade-300">MsgMart&apos;s AI checks each new listing for a few seconds before buyers see it. Open a product to add its photo or change anything.</p>}
          {fromPhoto && result.added.length > 0 && <p className="flex gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100"><AlertTriangle className="size-4 shrink-0" />These came from a photo. Look through the products once and compare the prices with your list.</p>}
          {noStockCount > 0 && <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">{noStockCount} product{noStockCount === 1 ? " had" : "s had"} no stock in your list, so the stock is {defaultStock}. Change it in Products.</p>}
          {failed > 0 && <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-100">{failed} row{failed === 1 ? "" : "s"} could not be read. Import those rows again.</p>}
          {result.skipped.length > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-100">
              <p className="font-medium">{result.skipped.length} not added:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">{result.skipped.map((item) => <li key={item.name}>{item.name}: {item.reason}</li>)}</ul>
            </div>
          )}
          {fixable > 0 && (
            <div className="rounded-2xl border border-shade-700 p-3">
              <p className="mb-2 text-shade-200">{fixable} product{fixable === 1 ? " is" : "s are"} missing a price or category, so {fixable === 1 ? "it was" : "they were"} not added.</p>
              <Button className="w-full rounded-full bg-brand-600 text-white hover:bg-brand-500" onClick={() => setStep("review")}>Fix and add {fixable === 1 ? "it" : "them"}</Button>
            </div>
          )}
          <Button variant="outline" className="w-full rounded-full" onClick={onClose}>Back to products</Button>
        </div>
      </Card>
    );
  }

  if (step === "reading" || step === "saving") {
    return (
      <Card title={step === "reading" ? "Reading your list" : "Adding your products"}>
        <div className="flex items-center gap-3 text-sm text-shade-200"><Loader2 className="size-5 animate-spin text-brand-300" />{progress}</div>
        <p className="mt-2 text-xs text-shade-500">Keep this page open. A long list takes a minute.</p>
      </Card>
    );
  }

  if (step === "review") {
    return (
      <div className="space-y-3 pb-28">
        <Card title="Check your products" description="These were not added yet because something is missing. Write what is missing, then tap Add at the bottom.">
          <Message error={error} />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-shade-300">
            <label className="flex items-center gap-2">Stock for products with none in the list
              <input aria-label="Default stock" inputMode="numeric" className={cn(small, "w-16 text-center")} value={defaultStock} onChange={(event) => setDefaultStock(digits(event.target.value))} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-full" onClick={() => setRows((list) => list.map((row) => ({ ...row, picked: !row.duplicate && problems(row, defaultStock).length === 0 })))}>Tick all that are ready</Button>
            <Button variant="outline" className="rounded-full" onClick={() => setRows((list) => list.map((row) => ({ ...row, picked: false })))}>Untick all</Button>
          </div>
        </Card>

        <ul className="space-y-3">
          {rows.map((row) => {
            const open = problems(row, defaultStock);
            return (
              <li key={row.key} className={cn("rounded-3xl border bg-shade-900/70 p-3", row.picked && open.length ? "border-rose-500/50" : row.picked ? "border-brand-500/50" : "border-shade-800")}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" aria-label={`Add ${row.name}`} className="mt-3 size-5 shrink-0" checked={row.picked} onChange={(event) => change(row.key, { picked: event.target.checked })} />
                  <div className="min-w-0 flex-1 space-y-2">
                    <input aria-label="Name" className={cn(small, "w-full font-medium")} value={row.name} maxLength={120} onChange={(event) => change(row.key, { name: event.target.value })} />
                    <div className="grid grid-cols-2 gap-2">
                      <input aria-label="Brand" placeholder="Brand" className={small} value={row.brand} maxLength={64} onChange={(event) => change(row.key, { brand: event.target.value })} />
                      <select aria-label="Category" className={cn(small, !row.categoryId && "border-rose-500/60")} value={row.categoryId} onChange={(event) => change(row.key, { categoryId: event.target.value })}>
                        <option value="">Category…</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                      </select>
                      <input aria-label="Price" placeholder="Price" inputMode="numeric" className={cn(small, !(Number(row.priceText) >= 1) && "border-rose-500/60")} value={row.priceText} onChange={(event) => change(row.key, { priceText: digits(event.target.value) })} />
                      <input aria-label="Stock" placeholder={row.variants.length ? "Sum of sizes" : `Stock (${defaultStock || "?"})`} inputMode="numeric" disabled={row.variants.length > 0} className={small} value={row.variants.length ? String(row.variants.reduce((sum, variant) => sum + variant.stock, 0)) : row.stockText} onChange={(event) => change(row.key, { stockText: digits(event.target.value) })} />
                    </div>
                    {row.oldText && <p className="text-xs text-shade-400">Was <s>{money(Number(row.oldText))}</s> before the discount.</p>}
                    {row.variants.length > 0 && <p className="text-xs text-shade-400">{row.variants.map((variant) => `${variant.label}: ${variant.stock}`).join(" · ")}</p>}
                    {row.issues.map((issue) => <p key={issue} className="text-xs text-amber-300">• {issue}</p>)}
                    {row.picked && open.length > 0 && <p className="text-xs text-rose-300">Fix before adding: {open.join(", ")}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-shade-800 bg-shade-950/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <div className="mx-auto flex max-w-2xl items-center gap-2">
            <Button variant="outline" className="rounded-full" onClick={onClose}><X className="size-4" />Leave</Button>
            <Button className="h-11 flex-1 rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={ready.length === 0 || blocked.length > 0} onClick={() => void save(ready)}>
              {blocked.length > 0 ? `Fix ${blocked.length} ticked product${blocked.length === 1 ? "" : "s"}` : ready.length === 0 ? "Tick products to add" : `Add ${ready.length} product${ready.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card title="Add many products at once" description="Upload your product list. The AI reads it and adds every product in it to your shop.">
      <Message error={error} />
      <div className="space-y-3">
        <input ref={sheetInput} type="file" hidden accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void fromSheet(file); }} />
        <input ref={photoInput} type="file" hidden accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void fromImage(file); }} />
        <input ref={cameraInput} type="file" hidden accept="image/*" capture="environment" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void fromImage(file); }} />
        <button type="button" onClick={() => sheetInput.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border border-shade-700 bg-shade-950/60 p-4 text-left">
          <FileSpreadsheet className="size-7 shrink-0 text-emerald-300" />
          <span><span className="block text-sm font-medium text-white">Excel or CSV file</span><span className="block text-xs text-shade-400">First row: column names (name, price, stock…). Then one product on each row. Up to 400 rows.</span></span>
        </button>
        <button type="button" onClick={() => photoInput.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border border-shade-700 bg-shade-950/60 p-4 text-left">
          <ImageIcon className="size-7 shrink-0 text-sky-300" />
          <span><span className="block text-sm font-medium text-white">Photo or screenshot of a list</span><span className="block text-xs text-shade-400">A price list, a printed or handwritten page. One page at a time.</span></span>
        </button>
        <button type="button" onClick={() => cameraInput.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border border-shade-700 bg-shade-950/60 p-4 text-left">
          <Camera className="size-7 shrink-0 text-brand-300" />
          <span><span className="block text-sm font-medium text-white">Take a photo now</span><span className="block text-xs text-shade-400">Hold the phone straight above the page, in good light, with the whole list in view.</span></span>
        </button>
        <ul className="list-disc space-y-1 pl-5 text-xs text-shade-400">
          <li>The AI never guesses prices: a price that is not in your list is left empty for you to write.</li>
          <li>Products with a price and category are added straight away; any that are missing something wait for you.</li>
          <li>Products already in your shop are not added twice.</li>
          <li>Photos of the products are added afterwards, one by one. You can change or hide any product later.</li>
        </ul>
        <Button variant="outline" className="w-full rounded-full" onClick={onClose}>Back to products</Button>
      </div>
    </Card>
  );
}
