"use client";

// How the store assistant's words and coupon answers look in the store chat.
import { getCountry } from "@/lib/country";
import { useState } from "react";
import { Check, Copy, Sparkles, TicketPercent } from "lucide-react";
import { cn } from "@/lib/utils";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The reply with coupon codes as tags and prices in bold, so the parts a buyer
 * looks for stand out in a sentence.
 */
export function AssistantText({ text, codes }: { text: string; codes: string[] }) {
  const pattern = new RegExp(`(${getCountry().currency}\\s?[\\d,]+|\\d+%(?:\\s?off)?${codes.length ? `|\\b(?:${codes.map(escape).join("|")})\\b` : ""})`, "g");
  const known = new Set(codes);
  return (
    <>
      {text.split(pattern).map((part, index) => {
        if (index % 2 === 0) return part;
        if (known.has(part)) return <span key={index} className="mx-0.5 rounded-md border border-dashed border-brand-400/60 bg-brand-500/15 px-1.5 py-px font-mono text-[12px] font-semibold tracking-wide text-brand-100">{part}</span>;
        return <strong key={index} className="font-semibold text-white">{part}</strong>;
      })}
    </>
  );
}

/** The small line above an answer written by the assistant. */
export function AssistantBadge() {
  return (
    <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold tracking-wider text-brand-300 uppercase">
      <Sparkles className="size-3" /> Store assistant
    </span>
  );
}

/** Every coupon as a ticket: tap to copy, or use it on the cart at checkout. */
export function CouponCards({ coupons, onUse }: { coupons: Array<{ code: string; about: string }>; onUse?: (code: string) => void }) {
  const [copied, setCopied] = useState("");
  if (!coupons.length) return null;
  return (
    <ul className="grid max-w-2xl gap-2 sm:grid-cols-2">
      {coupons.map((coupon) => (
        <li key={coupon.code} className="flex overflow-hidden rounded-2xl border border-brand-500/30 bg-shade-900/90">
          <span className="flex w-12 shrink-0 items-center justify-center border-r border-dashed border-brand-500/40 bg-gradient-to-b from-brand-600/40 to-brand-900/40 text-brand-200">
            <TicketPercent className="size-5" />
          </span>
          <div className="min-w-0 flex-1 p-3">
            <p className="font-mono text-sm font-bold tracking-wider text-white">{coupon.code}</p>
            <p className="mt-0.5 text-xs leading-snug text-shade-300">{coupon.about}</p>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(coupon.code).then(() => setCopied(coupon.code), () => undefined);
                }}
                className={cn("flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px]", copied === coupon.code ? "border-emerald-500/50 text-emerald-200" : "border-shade-700 text-shade-200 hover:text-white")}
              >
                {copied === coupon.code ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied === coupon.code ? "Copied" : "Copy"}
              </button>
              {onUse && (
                <button type="button" onClick={() => onUse(coupon.code)} className="rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-500">
                  Use on my cart
                </button>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
