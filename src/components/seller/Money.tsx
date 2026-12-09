"use client";

// What the seller earned and what they owe MsgMart: buyers pay the seller cash on
// delivery, and MsgMart's commission on each delivered order is paid to MsgMart.
import { useEffect, useState } from "react";
import { Loader2, Wallet } from "lucide-react";
import { Card } from "@/components/PageShell";
import { money } from "@/components/ToolFields";
import { sellerApi, type ShopMoney, type ShopPayment } from "@/lib/seller";
import { Message } from "./ui";

export function Money() {
  const [data, setData] = useState<{ balance: ShopMoney; payments: ShopPayment[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    sellerApi<{ balance: ShopMoney; payments: ShopPayment[] }>("payments").then(setData, (problem: Error) => setError(problem.message));
  }, []);
  const balance = data?.balance;

  return (
    <Card icon={Wallet} title="Money" description={`Buyers pay you cash on delivery. MsgMart's commission is ${balance?.percent ?? "a small"}% of the goods on each delivered order (not of delivery).`}>
      <Message error={error} />
      {!balance ? <Loader2 className="size-5 animate-spin text-shade-400" /> : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { label: "Delivered orders", value: String(balance.deliveredOrders) },
              { label: "Collected from buyers", value: money(balance.deliveredSales) },
              { label: "Yours to keep", value: money(balance.earned) },
              { label: "MsgMart commission", value: money(balance.commission) },
              { label: "Paid to MsgMart", value: money(balance.paid) },
              { label: balance.owed >= 0 ? "Still to pay MsgMart" : "Advance left with MsgMart", value: money(Math.abs(balance.owed)), warn: balance.owed > 0 },
            ].map((tile) => (
              <div key={tile.label} className="rounded-2xl border border-shade-800 bg-shade-950/50 p-3">
                <p className={tile.warn ? "text-lg font-semibold text-amber-300" : "text-lg font-semibold text-white"}>{tile.value}</p>
                <p className="text-xs text-shade-400">{tile.label}</p>
              </div>
            ))}
          </div>
          {balance.owed > 0 && <p className="mt-3 text-xs text-shade-400">Pay it above with your receipt; once MsgMart accepts it, it shows here.</p>}
          <h3 className="mt-4 text-sm font-semibold text-white">Payments to MsgMart</h3>
          {!data.payments.length ? <p className="mt-1 text-sm text-shade-400">None yet.</p> : (
            <ul className="mt-1 divide-y divide-shade-800 text-sm">
              {data.payments.map((payment) => (
                <li key={payment.id} className="flex justify-between gap-2 py-2">
                  <span className="text-shade-200">{new Date(payment.at).toLocaleDateString()}{payment.note && <span className="text-shade-400"> · {payment.note}</span>}</span>
                  <span className="text-white">{money(payment.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
