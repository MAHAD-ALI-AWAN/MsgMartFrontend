"use client";

// "My earnings": what a creator made from products sold through their reels.
import { getCountry } from "@/lib/country";
import { useEffect, useState } from "react";
import { creatorEarnings, type CreatorEarnings } from "@/lib/reels";
import { Bone } from "./Skeleton";
import { Sheet } from "./ui";

const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
const STATE = { pending: "Waiting (delivery and 7 day return time)", earned: "Earned", cancelled: "Cancelled or returned" } as const;

export function Earnings({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<CreatorEarnings | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    creatorEarnings().then(setData, (problem: Error) => setError(problem.message));
  }, []);

  return (
    <Sheet title="My earnings" onClose={onClose} className="max-h-[80%]">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {error ? (
          <p role="alert" className="text-sm text-rose-300">{error}</p>
        ) : !data ? (
          <Bone className="h-24 w-full rounded-xl" />
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-2 text-center">
              {([["To receive", data.owed], ["On the way", data.pending], ["Paid to you", data.paid]] as const).map(([label, value]) => (
                <div key={label} className="rounded-xl bg-neutral-800 px-1 py-3">
                  <dd className="text-sm font-bold">{money(value)}</dd>
                  <dt className="text-[11px] text-neutral-400">{label}</dt>
                </div>
              ))}
            </dl>
            <p className="text-xs text-neutral-400">
              You also earn when a shop&apos;s promoted reel is shown right after yours and someone follows, writes to, likes, comments on or opens it: you get most of what the shop pays for that, 7 days later (not for brand-new accounts). Add a product to a new reel. When someone opens it from your reel and buys it within 7 days, you earn the shop&apos;s share. It is yours 7 days after delivery, once the order can no longer be returned, and MsgMart sends it to your number.
            </p>
            {data.sales.length === 0 ? (
              <p className="py-4 text-center text-sm text-neutral-400">No earnings yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.sales.map((sale) => (
                  <li key={sale.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate">{sale.product}</span>
                      <span className="block text-[11px] text-neutral-400">{STATE[sale.state]}</span>
                    </span>
                    <span className={sale.state === "cancelled" ? "shrink-0 text-neutral-500 line-through" : "shrink-0 font-semibold text-emerald-400"}>{money(sale.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
