"use client";

import { Check, Package, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ChatOrder } from "@/data/chats";
import { useNow } from "@/hooks/use-now";
import {
  currentStepIndex,
  orderTimeline,
  TRACK_STEPS,
} from "@/lib/order-tracking";
import { cn } from "@/lib/utils";

export const PAYMENT_LABEL: Record<ChatOrder["payment"], string> = {
  cod: "Cash on delivery",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  card: "Card",
};

function formatStepTime(time: number): string {
  return new Date(time).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

interface OrderCardProps {
  order: ChatOrder;
  onAdvance?: (orderId: string) => void;
  showCustomer?: boolean;
}

export function OrderCard({ order, onAdvance, showCustomer }: OrderCardProps) {
  const now = useNow();
  const timeline = orderTimeline(order);
  // `now` is 0 on the server; treat that as "just placed".
  const index = now === 0 ? 0 : currentStepIndex(order, now);
  const delivered = index === TRACK_STEPS.length - 1;

  return (
    <Card
      size="sm"
      className="w-full max-w-md min-w-0 gap-0 border border-zinc-800 bg-zinc-900/95 py-0 text-zinc-100 shadow-md ring-0"
    >
      <CardContent className="space-y-3 px-3 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <Package className="size-4 text-emerald-400" />
              Order {order.id}
            </p>
            <p className="truncate text-xs text-zinc-400">
              {order.productName} · {order.seller}
            </p>
          </div>
          <Badge
            className={cn(
              "h-5 shrink-0 px-2 text-[10px] font-semibold",
              delivered
                ? "bg-emerald-500 text-zinc-950"
                : "bg-sky-500/15 text-sky-300"
            )}
          >
            {TRACK_STEPS[index].label}
          </Badge>
        </div>

        <ol className="space-y-0">
          {timeline.map((step, i) => {
            const done = i <= index;
            return (
              <li key={step.key} className="flex gap-2.5">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-full border",
                      done
                        ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                        : "border-zinc-700 bg-zinc-900"
                    )}
                  >
                    {done && <Check className="size-2.5" strokeWidth={3} />}
                  </span>
                  {i < timeline.length - 1 && (
                    <span
                      className={cn(
                        "h-4 w-px",
                        i < index ? "bg-emerald-500" : "bg-zinc-700"
                      )}
                    />
                  )}
                </div>
                <div className="flex flex-1 items-start justify-between gap-2 pb-1 text-[11px] leading-4">
                  <span className={done ? "text-zinc-100" : "text-zinc-500"}>
                    {step.label}
                  </span>
                  <span className="text-zinc-500">
                    {done ? "" : "Est. "}
                    {formatStepTime(step.time)}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <Truck className="size-3.5" />
            {PAYMENT_LABEL[order.payment]}
          </span>
          <span className="text-sm font-bold text-white tabular-nums">
            {order.currency} {order.total.toLocaleString()}
          </span>
        </div>

        {showCustomer && (
          <p className="text-[11px] text-zinc-500">
            {order.customer.name} · {order.customer.phone} ·{" "}
            {order.customer.address}, {order.customer.city}
          </p>
        )}

        {onAdvance && !delivered && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => onAdvance(order.id)}
            className="border-zinc-700 bg-zinc-800 text-[11px] text-zinc-300 hover:bg-zinc-700 hover:text-white"
          >
            Demo: simulate next step
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
