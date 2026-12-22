"use client";

// MsgMart Premium for anyone: what it is, whether this person has it, and the way to buy or renew it.
import { useEffect, useState } from "react";
import { Crown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cityNames, useDeliveryCities } from "@/lib/delivery-cities";
import { storeApi } from "@/lib/store";

export interface PremiumStatus {
  premium: boolean;
  until: string | null;
  price: number;
  days: number;
}

export const untilText = (until: string | null) => (until ? new Date(until).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

/** This person's Premium, checked again when they come back from the payment page. */
export function usePremium() {
  const [status, setStatus] = useState<PremiumStatus | null>(null);
  useEffect(() => {
    let live = true;
    // A person back from the payment page: Premium may have just been paid, so it is asked again whenever the app is shown.
    const look = () => void storeApi("premium/check", {}).catch(() => undefined).then(() => storeApi<PremiumStatus>("premium")).then((next) => live && setStatus(next), () => undefined);
    look();
    const again = () => { if (document.visibilityState === "visible") look(); };
    document.addEventListener("visibilitychange", again);
    return () => { live = false; document.removeEventListener("visibilitychange", again); };
  }, []);
  return status;
}

export function PremiumBadge({ status }: { status: PremiumStatus | null }) {
  if (!status) return null;
  return status.premium
    ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300"><Crown className="size-3" /> Premium</span>
    : <span className="rounded-full bg-shade-800 px-2 py-0.5 text-[11px] text-shade-300">Free</span>;
}

export function PremiumCard({ compact = false, why }: { compact?: boolean; why?: string }) {
  const status = usePremium();
  const cities = useDeliveryCities();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function buy() {
    setBusy(true);
    setError("");
    try {
      const { url } = await storeApi<{ url: string }>("premium", {});
      window.location.assign(url);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Premium could not start.");
      setBusy(false);
    }
  }

  if (!status) return compact ? null : <p className="px-4 py-6 text-center text-xs text-shade-500">Loading…</p>;
  return (
    <div className={compact ? "space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3" : "space-y-3 px-4 py-4"}>
      <div className="flex items-center gap-2">
        <Crown className="size-5 text-amber-300" />
        <p className="text-sm font-semibold text-white">MsgMart Premium</p>
        <span className="ml-auto"><PremiumBadge status={status} /></span>
      </div>
      {status.premium
        ? <p className="text-xs text-emerald-300">You have Premium until {untilText(status.until)}.</p>
        : <p className="text-xs text-amber-200">{why ?? "You are on the free plan."}</p>}
      <ul className="list-disc space-y-1 pl-5 text-xs text-shade-300">
        <li><b>Shops:</b> let MsgMart&apos;s riders deliver your orders. They open the parcel at the door and check it with the buyer.{cities && <> <b>MsgMart delivery is only in {cityNames(cities)} for now</b>, so a shop elsewhere cannot use it.</>}</li>
        <li><b>Buyers:</b> one cart from several shops, brought in one trip by one rider.</li>
      </ul>
      <p className="text-[11px] text-shade-400">PKR {status.price.toLocaleString("en-US")} for {status.days} days, paid by card. Buying again before it ends adds the days to what you have left.</p>
      {error && <p className="text-xs text-rose-300">{error}</p>}
      <Button type="button" disabled={busy} onClick={() => void buy()} className="h-10 w-full rounded-full bg-amber-500 text-black hover:bg-amber-400">
        {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        {status.premium ? "Renew Premium" : "Get Premium"}
      </Button>
    </div>
  );
}
