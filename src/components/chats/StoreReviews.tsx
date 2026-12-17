"use client";

import { useEffect, useState } from "react";
import { Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import type { ChatProductCard } from "@/data/chats";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

type Review = NonNullable<ChatProductCard["reviews"]>[number];

interface Summary {
  liked: string;
  disliked: string;
  /** English version of each review, in the same order. */
  translations?: Array<{ title: string; body: string }>;
}

// Reopening the same product should not ask the AI again.
const cache = new Map<string, Summary>();

/** Store reviews in English, with what buyers liked and disliked. */
export function StoreReviews({ reviews }: { reviews: Review[] }) {
  // Only reviews with text can be translated, so positions match the reply.
  const written = reviews.filter((review) => review.body.trim()).slice(0, 5);
  const key = written.map((review) => review.body).join("|");
  const [result, setResult] = useState<{ key: string; data?: Summary } | null>(null);
  const cached = cache.get(key);
  const current = cached ? { key, data: cached } : result?.key === key ? result : null;
  const data = current?.data;

  useEffect(() => {
    if (!key || cache.has(key)) return;
    let active = true;
    void (async () => {
      try {
        const res = await apiFetch("/api/ai/review-summary", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
          body: JSON.stringify({
            reviews: written.map(({ rating, title, body }) => ({ rating, title, body })),
          }),
        });
        if (!res.ok) throw new Error();
        const summary = (await res.json()) as Summary;
        cache.set(key, summary);
        if (active) setResult({ key, data: summary });
      } catch {
        if (active) setResult({ key });
      }
    })();
    return () => {
      active = false;
    };
    // The review text decides when to ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div className="space-y-2">
      {written.length > 1 && (!current || data?.liked || data?.disliked) && (
        <div className="space-y-1.5 rounded-xl border border-brand-500/25 bg-brand-500/5 p-3 text-sm">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-300">
            <Sparkles className="size-3.5" />
            AI summary of {written.length} reviews
          </p>
          {!data && <p className="text-shade-500">Reading reviews...</p>}
          {data?.liked && (
            <p className="flex items-start gap-2 text-shade-100">
              <ThumbsUp className="mt-0.5 size-4 shrink-0 text-brand-400" aria-label="Liked" />
              {data.liked}
            </p>
          )}
          {data && (
            <p className="flex items-start gap-2 text-shade-300">
              <ThumbsDown className="mt-0.5 size-4 shrink-0 text-rose-400" aria-label="Disliked" />
              {data.disliked || "No complaints in these reviews."}
            </p>
          )}
        </div>
      )}

      {reviews.map((review, index) => {
        const english = data?.translations?.[written.indexOf(review)];
        const translated = Boolean(english && english.body !== review.body.trim());
        const title = translated ? english?.title : review.title;
        return (
          <div key={index} className="rounded-xl border border-shade-800 bg-shade-900/70 p-3">
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-shade-500">
              <span className="text-amber-400">{"★".repeat(Math.round(review.rating))}</span>
              <span className="font-medium text-shade-300">{review.author}</span>
              {review.date && <span>· {review.date}</span>}
              {translated && <span>· Translated to English</span>}
            </p>
            {title && <p className="mt-1 text-sm font-medium text-shade-100">{title}</p>}
            <p className="mt-1 text-sm text-shade-300">{translated ? english?.body : review.body}</p>
          </div>
        );
      })}
    </div>
  );
}
