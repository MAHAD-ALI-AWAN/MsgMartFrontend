"use client";

// What buyers said about the shop's products. Like MsgMart's staff, a seller cannot remove a review.
import { useEffect, useState } from "react";
import { Loader2, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { field } from "@/components/ToolFields";
import { Card } from "@/components/PageShell";
import { sellerApi, type SellerReview } from "@/lib/seller";
import { Message } from "./ui";

const HIDDEN: Record<string, string> = { abuse: "abuse", "personal-info": "personal details", spam: "spam", gibberish: "no real words" };

export function Reviews() {
  const [reviews, setReviews] = useState<SellerReview[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    sellerApi<{ reviews: SellerReview[] }>("reviews").then(({ reviews: list }) => setReviews(list), (problem: Error) => setError(problem.message));
  }, []);
  const shown = reviews?.filter((review) => !review.hidden) ?? [];
  const average = shown.length ? shown.reduce((sum, review) => sum + review.rating, 0) / shown.length : 0;

  return (
    <Card icon={Star} title="Reviews" description="Only buyers whose order was delivered can review. Reviews cannot be removed, so buyers can trust them; abuse and spam are hidden automatically.">
      <Message error={error} />
      {!reviews ? <Loader2 className="size-5 animate-spin text-shade-400" /> : !reviews.length ? <p className="text-sm text-shade-400">No reviews yet. They come once buyers receive their orders.</p> : (
        <>
          <p className="mb-3 text-sm text-shade-200">★ {average.toFixed(1)} from {shown.length} {shown.length === 1 ? "review" : "reviews"}</p>
          <ul className="space-y-3">
            {reviews.map((review) => (
              <li key={review.id} className="rounded-2xl border border-shade-800 bg-shade-950/50 p-3 text-sm">
                <p className="text-xs text-shade-400">{review.emoji} {review.product} · {new Date(review.createdAt).toLocaleDateString()}</p>
                {review.hidden ? (
                  <p className="mt-1 text-xs text-amber-300">Hidden by the automatic check ({HIDDEN[review.hiddenReason] ?? review.hiddenReason}).</p>
                ) : (
                  <>
                    <p className="mt-1 text-amber-300">{"★".repeat(review.rating)}<span className="text-shade-600">{"★".repeat(5 - review.rating)}</span> <span className="text-shade-300">{review.author}</span></p>
                    {review.body && <p className="mt-1 text-shade-200">{review.body}</p>}
                    <Answer review={review} onSaved={(reply) => setReviews((old) => old?.map((item) => (item.id === review.id ? { ...item, reply } : item)) ?? null)} />
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/** The shop's public answer under a review; the AI can draft one to edit. */
function Answer({ review, onSaved }: { review: SellerReview; onSaved: (reply: string) => void }) {
  const [text, setText] = useState(review.reply);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"" | "draft" | "save">("");
  const [error, setError] = useState("");

  async function draft() {
    setBusy("draft");
    setError("");
    try {
      setText((await sellerApi<{ reply: string }>(`reviews/${review.id}/draft`, {})).reply);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function save(reply: string) {
    setBusy("save");
    setError("");
    try {
      await sellerApi(`reviews/${review.id}/reply`, { text: reply }, "PUT");
      onSaved(reply.trim());
      setOpen(false);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy("");
    }
  }

  if (!open) {
    return review.reply ? (
      <div className="mt-2 rounded-xl border-l-2 border-brand-500 bg-shade-900/60 p-2 text-xs text-shade-200">
        <p className="font-semibold text-brand-300">Your reply</p>
        <p>{review.reply}</p>
        <button type="button" className="mt-1 text-brand-300 underline" onClick={() => setOpen(true)}>Change</button>
      </div>
    ) : (
      <button type="button" className="mt-2 text-xs text-brand-300 underline" onClick={() => setOpen(true)}>Reply</button>
    );
  }
  return (
    <div className="mt-2 space-y-2">
      <textarea className={`${field} h-20 py-2`} value={text} onChange={(event) => setText(event.target.value.slice(0, 500))} placeholder="Your public answer, shown under the review" aria-label="Reply to this review" />
      <Message error={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="rounded-full" disabled={!!busy} onClick={() => void draft()}>
          {busy === "draft" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}Write with AI
        </Button>
        <Button type="button" className="rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={!!busy || !text.trim()} onClick={() => void save(text)}>Post reply</Button>
        {review.reply && <Button type="button" variant="outline" className="rounded-full text-rose-300" disabled={!!busy} onClick={() => void save("")}>Remove reply</Button>}
        <button type="button" className="text-xs text-shade-400 underline" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
