"use client";

// The shop's score out of 100 and its place among MsgMart's shops: buyers see the
// best shops first, so each part says what moves it.
import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { Card } from "@/components/PageShell";
import { sellerApi, type ShopScore } from "@/lib/seller";

export function Score() {
  const [data, setData] = useState<ShopScore | null>(null);
  useEffect(() => {
    sellerApi<ShopScore>("score").then(setData, () => undefined);
  }, []);
  if (!data) return null;
  return (
    <Card icon={Trophy} title={`Shop score: ${data.score} / 100`} description={data.isNew ? `New shop: you rank after established shops (#${data.rank} of ${data.of}) until you have delivered 10 orders or are 30 days old.` : data.rank ? `Rank #${data.rank} of ${data.of} shops. Buyers see higher-scored shops first.` : "Your shop is closed, so it has no rank right now."}>
      <ul className="space-y-2">
        {data.parts.map((part) => (
          <li key={part.key}>
            <div className="flex justify-between text-sm">
              <span className="text-shade-200">{part.label}</span>
              <span className="text-white">{part.points} / {part.max}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-shade-800">
              <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(part.points / part.max) * 100}%` }} />
            </div>
            <p className="mt-0.5 text-xs text-shade-400">{part.note}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
