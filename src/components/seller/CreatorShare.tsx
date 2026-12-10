"use client";

// The shop chooses whether people can sell its products through their reels, and for what share.
import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { Card } from "@/components/PageShell";
import { field } from "@/components/ToolFields";
import { sellerApi } from "@/lib/seller";
import { Message } from "./ui";

const CHOICES = [0, 3, 5, 10, 15, 20, 30];

export function CreatorShare() {
  const [percent, setPercent] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    sellerApi<{ percent: number }>("creator-share").then((data) => setPercent(data.percent), (problem: Error) => setError(problem.message));
  }, []);

  async function save(value: number) {
    setBusy(true);
    setError("");
    try {
      const data = await sellerApi<{ percent: number }>("creator-share", { percent: value }, "PUT");
      setPercent(data.percent);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Let creators sell for you" description="People show your products in their reels. You pay them only when it sells." icon={Users}>
      <div className="space-y-2">
        <select value={percent ?? 0} disabled={percent === null || busy} onChange={(event) => void save(Number(event.target.value))} className={field} aria-label="Creator's share">
          {[...new Set([...CHOICES, percent ?? 0])].sort((a, b) => a - b).map((value) => (
            <option key={value} value={value}>
              {value ? `On: creator gets ${value}% of the sale` : "Off"}
            </option>
          ))}
        </select>
        {Boolean(percent) && <p className="text-xs text-shade-400">This {percent}% is added to what you owe MsgMart for that order, and MsgMart pays the creator.</p>}
        <Message error={error} />
      </div>
    </Card>
  );
}
