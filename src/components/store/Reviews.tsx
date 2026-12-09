"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReportLink } from "@/components/ReportDialog";
import { storeApi, type ReviewList } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Stars } from "./ProductArt";

const date = (value: string) => new Date(value).toLocaleDateString("en-US", { dateStyle: "medium" });

export function Reviews({ productId, defaultName, onSaved }: { productId: number; defaultName: string; onSaved: () => void }) {
  const [list, setList] = useState<ReviewList>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    storeApi<ReviewList>(`products/${productId}/reviews`).then(
      (next) => active && setList(next),
      (problem: Error) => active && setError(problem.message)
    );
    return () => {
      active = false;
    };
  }, [productId]);

  if (error) return <p role="alert" className="text-xs text-rose-300">{error}</p>;
  if (!list) return <p className="flex items-center gap-2 text-xs text-shade-500"><Loader2 className="size-3.5 animate-spin" /> Loading reviews...</p>;

  const { reviews, canReview, hidden = [] } = list;
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
  const mine = reviews.find((review) => review.mine);

  async function remove() {
    try {
      setList(await storeApi<ReviewList>(`products/${productId}/reviews`, undefined, "DELETE"));
      onSaved();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The review could not be deleted.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl bg-shade-900 p-4">
        <div className="text-center">
          <p className="text-3xl font-bold text-white">{average.toFixed(1)}</p>
          <Stars value={average} />
          <p className="mt-1 text-[11px] text-shade-500">{reviews.length} reviews</p>
        </div>
        <ul className="min-w-0 flex-1 space-y-1">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = reviews.filter((review) => review.rating === star).length;
            return (
              <li key={star} className="flex items-center gap-2 text-[11px] text-shade-400">
                <span className="w-2">{star}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-shade-800">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} />
                </span>
                <span className="w-4 text-right">{count}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {canReview ? (
        <ReviewForm
          key={mine?.id ?? "new"}
          productId={productId}
          start={{ rating: mine?.rating ?? 0, author: mine?.author ?? defaultName, body: mine?.body ?? "" }}
          editing={Boolean(mine)}
          onSaved={(next) => {
            setList(next);
            onSaved();
          }}
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-shade-700 px-3 py-2.5 text-xs text-shade-400">Only buyers can review: you can write one once your order with this product is delivered.</p>
      )}

      <ul className="space-y-3">
        {reviews.map((review) => (
          <li key={review.id} className="flex gap-2.5">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-200">{review.author.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-white">
                {review.author}
                {review.sample ? (
                  <span className="rounded-full bg-shade-800 px-1.5 py-0.5 text-[10px] font-normal text-shade-400">Sample review</span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-300"><BadgeCheck className="size-3" /> Verified buyer{review.mine && " · you"}</span>
                )}
              </p>
              <p className="flex items-center gap-2 text-[10px] text-shade-500"><Stars value={review.rating} className="size-3" /> {date(review.createdAt)}{!review.mine && !review.sample && <ReportLink kind="review" targetId={review.id} className="ml-auto" />}</p>
              <p className={cn("mt-1 text-xs leading-relaxed break-words", review.hiddenReason ? "text-shade-500" : "text-shade-300")}>{review.body}</p>
              {review.hiddenReason && (
                <p className="mt-1 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2 py-1 text-[11px] text-amber-200">
                  Only you can see this: it is hidden for {HIDDEN_TEXT[review.hiddenReason] ?? "breaking the review rules"}. Edit it above to post it again.
                </p>
              )}
              {review.reply && (
                <div className="mt-1.5 rounded-lg border-l-2 border-brand-500 bg-shade-950/60 px-2 py-1 text-[11px] text-shade-300">
                  <span className="font-semibold text-brand-300">Seller&apos;s reply: </span>
                  {review.reply}
                </div>
              )}
              {review.mine && (
                <button type="button" onClick={() => void remove()} className="mt-1 text-[11px] text-rose-300 hover:underline">
                  Delete my review
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {hidden.length > 0 && (
        <p className="text-[11px] text-shade-500">
          {hidden.map(({ reason, count }) => `${count} review${count === 1 ? "" : "s"} hidden for ${HIDDEN_TEXT[reason] ?? "breaking the review rules"}`).join(" · ")}. Their stars still count.
        </p>
      )}
    </div>
  );
}

/** Why the store's AI check hid a review. Never for being negative. */
const HIDDEN_TEXT: Record<string, string> = { abuse: "abusive language", "personal-info": "personal details", spam: "advertising or spam", gibberish: "text with no meaning" };

function ReviewForm({ productId, start, editing, onSaved }: {
  productId: number;
  start: { rating: number; author: string; body: string };
  editing: boolean;
  onSaved: (list: ReviewList) => void;
}) {
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const ready = form.rating > 0 && form.author.trim().length >= 2 && form.body.trim().length >= 5;
  const field = "border-shade-700 bg-shade-950 text-sm text-white placeholder:text-shade-500";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setNote("");
    try {
      onSaved(await storeApi<ReviewList>(`products/${productId}/reviews`, form));
      setNote("Your review is saved.");
    } catch (problem) {
      setNote(problem instanceof Error ? problem.message : "The review could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-2xl border border-brand-500/30 bg-brand-500/5 p-3">
      <p className="text-xs font-semibold text-white">{editing ? "Edit your review" : "Write a review"}</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} type="button" role="radio" aria-checked={form.rating === star} aria-label={`${star} stars`} onClick={() => setForm({ ...form, rating: star })}>
            <Star className={cn("size-7", star <= form.rating ? "fill-amber-400 text-amber-400" : "text-shade-600")} />
          </button>
        ))}
      </div>
      <Input value={form.author} maxLength={40} onChange={(event) => setForm({ ...form, author: event.target.value })} placeholder="Your name" aria-label="Your name" className={cn("h-10", field)} />
      <textarea value={form.body} maxLength={500} rows={3} onChange={(event) => setForm({ ...form, body: event.target.value })} placeholder="How was it?" aria-label="Your review" className={cn("w-full resize-none rounded-lg border px-3 py-2 outline-none focus-visible:border-brand-500/60", field)} />
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={!ready || busy} className="h-9 rounded-full bg-brand-600 px-4 text-xs text-white hover:bg-brand-500">
          {busy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
          {editing ? "Update" : "Post review"}
        </Button>
        {note && <p role="status" className="text-xs text-shade-400">{note}</p>}
      </div>
    </form>
  );
}
