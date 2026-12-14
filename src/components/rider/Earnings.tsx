"use client";

// What the rider has delivered, what they earned, the cash they hold, and who owes whom.
import { useCallback, useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { Card } from "@/components/PageShell";
import { money } from "@/components/ToolFields";
import { riderApi, type RiderMoney } from "@/lib/rider";
import { cn } from "@/lib/utils";

export function Earnings() {
  const [data, setData] = useState<RiderMoney | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => riderApi<RiderMoney | null>("history").then((next) => setData(next), (problem: Error) => setError(problem.message)), []);
  useEffect(() => {
    void load();
    // A delivery just confirmed in the card above.
    window.addEventListener("rider-delivered", load);
    return () => window.removeEventListener("rider-delivered", load);
  }, [load]);
  if (error) return <p role="alert" className="text-sm text-rose-300">{error}</p>;
  if (!data) return null;
  const owed = data.net >= 0;
  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-brand-500/15 text-brand-300"><Wallet className="size-5" /></span>
        <div>
          <h2 className="font-semibold text-white">My earnings</h2>
          <p className="text-xs text-shade-400">You keep the delivery charge the buyer paid, except MsgMart&apos;s service fee.</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-shade-900 p-3"><dt className="text-[11px] text-shade-400">Delivered in all</dt><dd className="text-lg font-bold text-white">{data.delivered}</dd></div>
        <div className="rounded-xl bg-shade-900 p-3"><dt className="text-[11px] text-shade-400">MsgMart paid me</dt><dd className="text-lg font-bold text-white">{money(data.paidOut)}</dd></div>
        <div className="rounded-xl bg-shade-900 p-3"><dt className="text-[11px] text-shade-400">My earnings</dt><dd className="text-lg font-bold text-emerald-300">{money(data.earned)}</dd></div>
        <div className="rounded-xl bg-shade-900 p-3"><dt className="text-[11px] text-shade-400">Cash I hold from buyers</dt><dd className="text-lg font-bold text-amber-300">{money(data.cash)}</dd></div>
      </dl>
      <p className={cn("rounded-xl px-3 py-2.5 text-sm font-semibold", data.net === 0 ? "bg-shade-900 text-shade-300" : owed ? "bg-emerald-500/15 text-emerald-200" : "bg-amber-500/15 text-amber-200")}>
        {data.net === 0 ? "You and MsgMart are even." : owed ? `MsgMart owes you ${money(data.net)}.` : `You owe MsgMart ${money(-data.net)}: the cash you hold, less your earnings and what you already handed in.`}
      </p>
      {data.payments.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-shade-200">Payments</p>
          <ul className="space-y-1.5">
            {data.payments.slice(0, 20).map((row) => (
              <li key={row.id} className={cn("rounded-xl border border-shade-800 px-3 py-2 text-xs", row.reversed && "opacity-50")}>
                <p className="flex justify-between gap-2 font-semibold text-shade-100"><span>{row.direction === "out" ? "MsgMart paid me" : "I handed cash to MsgMart"}</span><span className={row.direction === "out" ? "text-emerald-300" : "text-amber-300"}>{money(row.amount)}</span></p>
                <p className="text-shade-400">{new Date(row.createdAt).toLocaleDateString()} · {row.method}{row.note ? ` · ${row.note}` : ""}{row.reversed ? " · undone by staff" : ""}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.orders.length > 0 && (
        <ul className="space-y-1.5">
          {data.orders.slice(0, 30).map((order) => (
            <li key={order.id} className="rounded-xl border border-shade-800 px-3 py-2 text-xs">
              <p className="flex justify-between gap-2 font-semibold text-shade-100"><span>Order #{order.id} · {order.customerName}</span><span className={order.counted ? "text-emerald-300" : "text-shade-500"}>+{money(order.earn)}</span></p>
              <p className="text-shade-400">{order.deliveredAt ? new Date(order.deliveredAt).toLocaleDateString() : ""}{order.receivedBy ? ` · taken by ${order.receivedBy}` : ""}{order.cash ? ` · cash ${money(order.cash)}` : " · paid by card"}{order.counted ? "" : " · settled earlier"}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
