"use client";

// The buyer's own invite code: a friend gets money off their first order, and the buyer gets the same once it is delivered.
import { useEffect, useState } from "react";
import { Copy, Gift, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { money, storeApi, type Referral } from "@/lib/store";

export function InviteFriends({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<Referral>();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    storeApi<Referral>("referral").then(setData, (problem: Error) => setError(problem.message));
  }, []);
  const message = data ? `MsgMart par chat karke shopping karein. Mera code ${data.code} lagayein aur pehle order par ${money(data.amount)} off payein (order ${money(data.minimum)} ya zyada).` : "";

  async function copy() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.code);
      setCopied(true);
    } catch {
      setError("The code could not be copied. Press and hold it to copy.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base text-white"><Gift className="size-4 text-brand-300" /> Invite friends</DialogTitle>
          <DialogDescription className="text-sm text-shade-400">
            {data ? `Your friend gets ${money(data.amount)} off their first MsgMart order of ${money(data.minimum)} or more. Once it is delivered, you get ${money(data.amount)} off your next order: type your own code at checkout.` : "Your own code for friends."}
          </DialogDescription>
        </DialogHeader>
        {!data && !error && <Loader2 className="mx-auto size-6 animate-spin text-shade-400" />}
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        {data && (
          <div className="space-y-3">
            <p className="select-all rounded-2xl bg-brand-500/15 py-3 text-center font-mono text-2xl font-bold tracking-widest text-white">{data.code}</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => void copy()} className="h-10 flex-1 rounded-full text-xs"><Copy className="size-4" /> {copied ? "Copied" : "Copy code"}</Button>
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-xs font-medium text-white hover:bg-emerald-500"><Share2 className="size-4" /> WhatsApp</a>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-shade-900 p-2"><dt className="text-shade-400">Friends</dt><dd className="text-lg font-semibold text-white">{data.invited}</dd></div>
              <div className="rounded-xl bg-shade-900 p-2"><dt className="text-shade-400">Earned</dt><dd className="text-lg font-semibold text-white">{data.earned}</dd></div>
              <div className="rounded-xl bg-shade-900 p-2"><dt className="text-shade-400">To use</dt><dd className="text-lg font-semibold text-emerald-300">{data.available}</dd></div>
            </dl>
            <p className="text-[11px] leading-snug text-shade-500">Up to 10 friends a month. Each reward is {money(data.amount)} off one order.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
