"use client";

// Under your own reel: how long people watch it, and whether it sells.
import { useEffect, useState } from "react";
import { reelInsights, type ReelInsights } from "@/lib/reels";
import { Bone } from "./Skeleton";

export function Insights({ reelId }: { reelId: number }) {
  const [data, setData] = useState<ReelInsights | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    reelInsights(reelId).then(setData, (problem: Error) => setError(problem.message));
  }, [reelId]);

  if (error) return <p className="text-xs text-rose-300">{error}</p>;
  if (!data) return <Bone className="h-14 w-full rounded-lg" />;

  const numbers: Array<[string, string]> = [
    ["Average watch", data.averageSeconds ? `${data.averageSeconds}s${data.seconds ? ` of ${data.seconds}s` : ""}` : "-"],
    ...(data.hasProduct ? ([["Opened product", String(data.productOpens)], ["Sales", String(data.sales)]] as Array<[string, string]>) : []),
  ];

  return (
    <dl aria-label="Insights" className="flex gap-2 pt-1 text-center">
      {numbers.map(([label, value]) => (
        <div key={label} className="flex-1 rounded-lg bg-neutral-800 px-1 py-2">
          <dd className="text-sm font-bold">{value}</dd>
          <dt className="text-[11px] text-neutral-400">{label}</dt>
        </div>
      ))}
    </dl>
  );
}
