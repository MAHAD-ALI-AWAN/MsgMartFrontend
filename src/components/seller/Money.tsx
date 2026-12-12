"use client";

// What the seller earned and what they owe MsgMart: buyers pay the seller cash on
// delivery, and MsgMart's commission on each delivered order is paid to MsgMart.
import { useEffect, useState } from "react";
import { Loader2, Wallet } from "lucide-react";
import { Card } from "@/components/PageShell";
import { money } from "@/components/ToolFields";
import { sellerApi, type ShopMoney, type ShopPayment, type Statement } from "@/lib/seller";
import { Message } from "./ui";

export function Money() {
  const [data, setData] = useState<{ balance: ShopMoney; payments: ShopPayment[] } | null>(null);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    sellerApi<{ balance: ShopMoney; payments: ShopPayment[] }>("payments").then(setData, (problem: Error) => setError(problem.message));
    sellerApi<{ statements: Statement[] }>("statements").then((result) => setStatements(result.statements), () => undefined);
  }, []);
  const balance = data?.balance;

  return (
    <Card icon={Wallet} title="Money" description={`Cash orders are paid to you on delivery; card orders are paid to MsgMart, which sends you the rest after the month. MsgMart's commission is ${balance?.percent ?? "a small"}% of the goods on each delivered order (not of delivery). Card orders carry an extra 5% card fee, taken from your price; the buyer pays nothing extra.`}>
      <Message error={error} />
      {!balance ? <Loader2 className="size-5 animate-spin text-shade-400" /> : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { label: "Delivered orders", value: String(balance.deliveredOrders) },
              { label: "Cash collected from buyers", value: money(balance.cashSales ?? balance.deliveredSales) },
              ...((balance.cardSales ?? 0) > 0 ? [{ label: "Paid by card to MsgMart", value: money(balance.cardSales ?? 0), warn: false }] : []),
              { label: "Yours to keep", value: money(balance.earned) },
              { label: "MsgMart commission", value: money(balance.commission) },
              { label: "Paid to MsgMart", value: money(balance.paid) },
              { label: balance.owed >= 0 ? "Still to pay MsgMart" : (balance.cardSales ?? 0) > 0 ? "MsgMart will send you" : "Advance left with MsgMart", value: money(Math.abs(balance.owed)), warn: balance.owed > 0 },
            ].map((tile) => (
              <div key={tile.label} className="rounded-2xl border border-shade-800 bg-shade-950/50 p-3">
                <p className={tile.warn ? "text-lg font-semibold text-amber-300" : "text-lg font-semibold text-white"}>{tile.value}</p>
                <p className="text-xs text-shade-400">{tile.label}</p>
              </div>
            ))}
          </div>
          {balance.owed > 0 && <p className="mt-3 text-xs text-shade-400">Pay it above with your receipt; once MsgMart accepts it, it shows here.</p>}
          <h3 className="mt-4 text-sm font-semibold text-white">Monthly statements</h3>
          {!statements.length ? <p className="mt-1 text-sm text-shade-400">Your first statement is made on the 1st of next month.</p> : (
            <ul className="mt-1 divide-y divide-shade-800 text-sm">
              {statements.map((row) => (
                <li key={row.id} className="py-2">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-white">{row.month}</span>
                    <span className={row.net > 0 ? "text-amber-300" : "text-emerald-300"}>{row.net > 0 ? `You owe ${money(row.net)}` : row.net < 0 ? (row.payoutAt ? `Sent to you ${money(-row.net)}` : `MsgMart sends you ${money(-row.net)}`) : "Nothing to pay"}</span>
                  </div>
                  <p className="text-xs text-shade-400">Cash: {row.codOrders} orders, {money(row.codSales)} · Card: {row.cardOrders} orders, {money(row.cardSales)} · Commission {money(row.codCommission + row.cardCommission)}{row.payoutRef ? ` · Ref ${row.payoutRef}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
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
