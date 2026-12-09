"use client";

// What buyers asked this shop's assistant for that the shop does not sell: ideas for new stock.
import { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { Card } from "@/components/PageShell";
import { sellerApi } from "@/lib/seller";

interface Wish {
  item: string;
  count: number;
  thisWeek: number;
}

export function Wishes() {
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  useEffect(() => {
    sellerApi<{ wishes: Wish[] }>("demand").then(({ wishes: list }) => setWishes(list), () => setWishes([]));
  }, []);
  if (!wishes) return null;
  return (
    <Card icon={Lightbulb} title="Asked for, but not in your shop" description="What buyers asked your shop's AI assistant for in the last 4 weeks that you do not sell. Only the item is counted, never who asked.">
      {!wishes.length ? (
        <p className="text-sm text-shade-400">Nothing yet. When buyers ask for something you do not have, it shows here.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {wishes.slice(0, 10).map((wish) => (
            <li key={wish.item} className="flex justify-between gap-2 text-shade-200">
              <span className="truncate capitalize">{wish.item}</span>
              <span className="shrink-0 text-shade-400">{wish.count} {wish.count === 1 ? "time" : "times"}{wish.thisWeek ? ` · ${wish.thisWeek} this week` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
