"use client";

// Paying MsgMart's commission: each month's delivered orders are paid for by midnight on the month's last day,
// with the transfer's receipt. MsgMart checks the receipt; an unpaid day closes the shop.
import { getCountry } from "@/lib/country";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Receipt } from "lucide-react";
import { Card } from "@/components/PageShell";
import { money } from "@/components/ToolFields";
import { receiptUrl, sellerApi, uploadReceipt, type Settlements } from "@/lib/seller";
import { Message, small } from "./ui";

const STATE = { pending: "Waiting for MsgMart", approved: "Received", rejected: "Not accepted" } as const;
const STATE_CLASS = { pending: "text-amber-300", approved: "text-emerald-300", rejected: "text-rose-300" } as const;

/** A receipt made small enough to send (phone photos are often over the 4 MB limit), still readable. */
async function toReceiptPhoto(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("That file is not a photo we can use. Try a JPG or PNG.");
  });
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("The photo could not be read."))), "image/jpeg", 0.85));
}

export function Settle({ onPaid }: { onPaid?: () => void }) {
  const [data, setData] = useState<Settlements | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("JazzCash");
  const [reference, setReference] = useState("");
  const [account, setAccount] = useState("");
  const [advance, setAdvance] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [showing, setShowing] = useState<string | null>(null);

  const load = useCallback(() => {
    sellerApi<Settlements>("settlements").then((next) => {
      setData(next);
      // toPay already leaves out the payments being checked.
      setAmount((old) => old || (next.dues.toPay > 0 ? String(next.dues.toPay) : ""));
    }, (problem: Error) => setError(problem.message));
  }, []);
  useEffect(load, [load]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSent("");
    if (!photo) return setError("Add the photo or screenshot of your receipt.");
    setBusy(true);
    try {
      const small = await toReceiptPhoto(photo);
      const row = await sellerApi<{ id: number }>("settlements", { amount: Number(amount), method, reference: reference.trim(), account: account.trim(), advance });
      await uploadReceipt(row.id, small).catch((problem: Error) => {
        // The payment is saved: show it, so its receipt can be added from the list.
        load();
        throw new Error(`${problem.message} Your payment is saved: tap "Add receipt" beside it below.`);
      });
      setSent("Sent. MsgMart checks your receipt and you get a notification.");
      setAmount("");
      setReference("");
      setAccount("");
      setAdvance(false);
      setPhoto(null);
      load();
      onPaid?.();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function addReceipt(id: number, file: File) {
    setError("");
    setSent("");
    setBusy(true);
    try {
      await uploadReceipt(id, await toReceiptPhoto(file));
      setSent("Sent. MsgMart checks your receipt and you get a notification.");
      setPhoto(null);
      setAmount("");
      load();
      onPaid?.();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function show(id: number) {
    try {
      setShowing(await receiptUrl(id));
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  const dues = data?.dues;
  const left = dues?.toPay ?? 0;
  return (
    <Card icon={Receipt} title="Pay MsgMart's commission" description="Pay each month's commission before the month ends (midnight on its last day) and send the receipt. If a month stays unpaid, your shop closes until you pay.">
      <Message error={error} />
      {sent && <p role="status" className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{sent}</p>}
      {!data || !dues ? <Loader2 className="size-5 animate-spin text-shade-400" /> : (
        <>
          {data.blocked && (
            <p role="alert" className="mb-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              {dues.overdue > 0
                ? `Your shop is closed: ${money(dues.overdue)} from an earlier month is unpaid. Pay it below; your shop opens again once MsgMart accepts your receipt.`
                : "Your shop is closed until MsgMart accepts your receipt. You get a notification when it opens again."}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "To pay now", value: money(Math.max(0, left)), warn: left > 0 },
              { label: "Overdue", value: money(dues.overdue), warn: dues.overdue > 0 },
              { label: "Being checked", value: money(dues.pending) },
              { label: "Days paid late", value: String(data.lateDays), warn: data.lateDays > 0 },
            ].map((tile) => (
              <div key={tile.label} className="rounded-2xl border border-shade-800 bg-shade-950/50 p-3">
                <p className={tile.warn ? "text-lg font-semibold text-amber-300" : "text-lg font-semibold text-white"}>{tile.value}</p>
                <p className="text-xs text-shade-400">{tile.label}</p>
              </div>
            ))}
          </div>
          {data.probation.active && (
            <p className="mt-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-100">
              New shop: until it is {data.probation.daysLeft} more days old or has delivered {data.probation.ordersLeft} more orders (whichever comes first) it can have at most {data.probation.openLimit} orders open at a time, cannot run timed flash deals, and ranks after established shops.
              An advance of {money(data.advance.min)} or more lifts all of this while it lasts.
            </p>
          )}
          {data.probation.backed && <p className="mt-3 text-xs text-emerald-300">Your advance ({money(data.probation.credit)} left) lifts the new-shop limits. MsgMart&apos;s commission is taken from it as orders are delivered.</p>}
          {left > 0 && <p className="mt-2 text-xs text-shade-400">This month&apos;s deadline: {new Date(dues.deadline).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}. Late months lower your shop&apos;s score.</p>}

          {left > 0 || advance ? (
            <form onSubmit={send} className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="text-xs text-shade-400">Amount ({getCountry().currency})
                <input className={`${small} mt-1 w-full`} type="number" min={advance ? data.advance.min : 1} max={advance ? data.advance.max : left} required value={amount} onChange={(event) => setAmount(event.target.value)} />
              </label>
              <label className="text-xs text-shade-400">Paid by
                <select className={`${small} mt-1 w-full`} value={method} onChange={(event) => setMethod(event.target.value)}>
                  {data.methods.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              <label className="text-xs text-shade-400">Account you paid from
                <input className={`${small} mt-1 w-full`} required={method !== "Cash to MsgMart"} minLength={6} maxLength={34} value={account} onChange={(event) => setAccount(event.target.value)} placeholder="JazzCash / Easypaisa number or bank account" autoComplete="off" />
              </label>
              <label className="text-xs text-shade-400">Transaction id on the receipt
                <input className={`${small} mt-1 w-full`} required minLength={3} maxLength={60} pattern="[A-Za-z0-9 #/\-]+" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. 0123456789" />
              </label>
              <label className="text-xs text-shade-400">Receipt photo or screenshot
                <input className="mt-1 block w-full text-sm text-shade-300 file:mr-2 file:rounded-lg file:border-0 file:bg-shade-800 file:px-2 file:py-1 file:text-white" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} />
              </label>
              <label className="flex items-center gap-2 text-xs text-shade-300 sm:col-span-2">
                <input type="checkbox" checked={advance} onChange={(event) => { setAdvance(event.target.checked); setAmount(event.target.checked ? String(data.advance.min) : left > 0 ? String(left) : ""); }} />
                This is an advance (optional): commission is taken from it as orders are delivered ({money(data.advance.min)} to {money(data.advance.max)})
              </label>
              <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">
                {busy ? "Sending…" : `Send ${amount ? money(Number(amount)) : "payment"}${advance ? " as advance" : ""}`}
              </button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-emerald-300">{dues.pending ? "Nothing more to pay: MsgMart is checking your receipt." : "You owe MsgMart nothing right now."}
              <button type="button" onClick={() => { setAdvance(true); setAmount(String(data.advance.min)); }} className="ml-2 text-xs text-brand-300 underline">Pay an advance</button>
            </p>
          )}

          <h3 className="mt-4 text-sm font-semibold text-white">Your payments</h3>
          {!data.settlements.length ? <p className="mt-1 text-sm text-shade-400">None yet.</p> : (
            <ul className="mt-1 divide-y divide-shade-800 text-sm">
              {data.settlements.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-shade-200">
                    {new Date(row.createdAt).toLocaleDateString()} · {row.advance ? "Advance · " : ""}{row.method} {row.reference}
                    <span className={`ml-1 ${STATE_CLASS[row.state]}`}>· {row.state === "pending" && !row.hasReceipt ? "Receipt missing: not counted yet" : STATE[row.state]}</span>
                    {row.state === "rejected" && row.note && <span className="block text-xs text-rose-300">{row.note}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    {row.state === "pending" && !row.hasReceipt && (
                      <label className="cursor-pointer rounded-lg bg-brand-600 px-2 py-1 text-xs text-white">
                        Add receipt
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={busy}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) void addReceipt(row.id, file);
                          }}
                        />
                      </label>
                    )}
                    {row.hasReceipt && <button type="button" onClick={() => void show(row.id)} className="text-xs text-brand-300 underline">Receipt</button>}
                    <span className="text-white">{money(row.amount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {showing && (
            <div role="dialog" aria-label="Receipt" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => { URL.revokeObjectURL(showing); setShowing(null); }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a private blob, not a public image */}
              <img src={showing} alt="Payment receipt" className="max-h-[85vh] max-w-full rounded-xl" />
            </div>
          )}
        </>
      )}
    </Card>
  );
}
