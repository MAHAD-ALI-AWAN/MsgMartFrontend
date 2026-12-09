"use client";

// A shop's reels: short videos, usually of one product, shown to buyers in the Reels feed.
import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Film, Loader2, Trash2 } from "lucide-react";
import { Card } from "@/components/PageShell";
import { field, primary } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { deleteReel, MAX_REEL_BYTES, MAX_REEL_SECONDS, myReels, reelFileUrl, shrinkVideo, uploadReel, videoLength, type MyReel } from "@/lib/reels";
import { sellerApi, type SellerProduct } from "@/lib/seller";
import { Message } from "./ui";

export function Reels() {
  const [reels, setReels] = useState<MyReel[] | null>(null);
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [caption, setCaption] = useState("");
  const [productId, setProductId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(() => myReels().then(setReels, (problem: Error) => setError(problem.message)), []);
  useEffect(() => {
    void load();
    sellerApi<{ products: SellerProduct[] }>("products").then((data) => setProducts(data.products), () => undefined);
  }, [load]);

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const seconds = await videoLength(file);
      if (seconds > MAX_REEL_SECONDS + 1) throw new Error(`A reel can be up to ${MAX_REEL_SECONDS} seconds. This one is ${Math.round(seconds)}.`);
      setNote("Getting the video ready...");
      const ready = await shrinkVideo(file, seconds, (done) => setNote(`Getting the video ready... ${Math.round(done * 100)}%`));
      if (ready.size > MAX_REEL_BYTES) throw new Error("That video is still over 25 MB. Choose a shorter one.");
      setNote("Uploading...");
      await uploadReel(ready, { caption: caption.trim(), productId: productId ? Number(productId) : undefined, seconds });
      setCaption("");
      setProductId("");
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setNote("");
      setBusy(false);
    }
  }

  async function remove(reel: MyReel) {
    if (!window.confirm("Delete this reel?")) return;
    try {
      await deleteReel(reel.id);
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <Card title="Post a reel" description={`A video of up to ${MAX_REEL_SECONDS} seconds. Buyers see it in Reels and can go straight to your shop.`} icon={Film}>
        <div className="space-y-3">
          <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={140} placeholder="Say something about it (optional)" className={field} />
          <select value={productId} onChange={(event) => setProductId(event.target.value)} className={field} aria-label="Product shown">
            <option value="">No product</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
          <input ref={picker} type="file" accept="video/*" className="sr-only" aria-label="Choose a video" onChange={(event) => void choose(event)} />
          <Button type="button" disabled={busy} className={primary} onClick={() => picker.current?.click()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Film className="size-4" />}
            {busy ? note || "Please wait..." : "Choose a video"}
          </Button>
          <Message error={error} />
        </div>
      </Card>

      {reels === null ? (
        <p className="text-sm text-shade-400">Loading...</p>
      ) : reels.length === 0 ? (
        <p className="text-sm text-shade-400">You have not posted a reel yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {reels.map((reel) => (
            <li key={reel.id} className="overflow-hidden rounded-2xl border border-shade-800 bg-shade-900/70">
              <video src={`${reelFileUrl(reel.file)}#t=0.5`} preload="metadata" muted playsInline controls className="aspect-[9/16] w-full bg-black object-cover" />
              <div className="space-y-1 p-2 text-xs text-shade-300">
                <p className="line-clamp-2 text-white">{reel.caption || "No caption"}</p>
                <p className="flex items-center gap-1">
                  <Eye className="size-3" /> {reel.views}
                  {reel.status === "hidden" && <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-300">Hidden</span>}
                </p>
                <button type="button" onClick={() => void remove(reel)} className="flex items-center gap-1 text-rose-300" aria-label="Delete reel">
                  <Trash2 className="size-3" /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
