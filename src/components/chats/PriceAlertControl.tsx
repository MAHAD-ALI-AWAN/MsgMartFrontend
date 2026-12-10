"use client";

import { useState } from "react";
import { Bell, BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatProductCard } from "@/data/chats";
import { useAlerts } from "@/hooks/use-user-data";
import { askToNotify } from "@/lib/notify";

export function PriceAlertControl({ product }: { product: ChatProductCard }) {
  const { alerts, setAlerts } = useAlerts();
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState("");
  const alert = alerts.find((item) => item.sourceUrl === product.sourceUrl);
  // "45,000.50" is 45000: commas and spaces group digits, a point starts the paisa.
  const amount = Math.floor(Number(target.replace(/[,\s]/g, "").match(/\d+(\.\d+)?/)?.[0] ?? 0));

  function open() {
    // Suggest a target a little under today's price.
    setTarget(String(Math.floor((product.price * 0.95) / 100) * 100));
    setEditing(true);
  }

  function save() {
    if (!product.sourceUrl || amount <= 0) return;
    void askToNotify();
    setAlerts((prev) => [
      ...prev.filter((item) => item.sourceUrl !== product.sourceUrl),
      {
        id: `alert-${Date.now()}`,
        productId: product.sourceUrl!,
        productName: product.name,
        currency: product.currency,
        targetPrice: amount,
        lastPrice: product.price,
        sourceUrl: product.sourceUrl,
        createdAt: new Date().toISOString(),
      },
    ]);
    setEditing(false);
  }

  return (
    <div className="border-t border-shade-800 px-3 py-2 text-xs">
      {alert ? (
        <div className="flex items-center justify-between gap-2 text-brand-300">
          <span className="flex items-center gap-1.5">
            <BellRing className="size-3.5" />
            Alert set for {alert.currency} {alert.targetPrice.toLocaleString()} or less
          </span>
          <button
            type="button"
            aria-label="Remove price alert"
            onClick={() => setAlerts((prev) => prev.filter((item) => item.id !== alert.id))}
            className="rounded p-1 text-shade-500 hover:text-rose-400"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : editing ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <span className="shrink-0 text-shade-400">Tell me at</span>
          <Input
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            inputMode="decimal"
            aria-label="Target price"
            className="h-7 min-w-0 border-shade-700 bg-shade-950 text-xs"
          />
          <Button type="submit" size="xs" disabled={amount <= 0} className="bg-brand-600 text-white hover:bg-brand-500">
            Set
          </Button>
          <button type="button" aria-label="Cancel" onClick={() => setEditing(false)} className="text-shade-500">
            <X className="size-3.5" />
          </button>
        </form>
      ) : (
        <button type="button" onClick={open} className="flex items-center gap-1.5 text-shade-400 hover:text-brand-300">
          <Bell className="size-3.5" />
          Price drop alert
        </button>
      )}
    </div>
  );
}
