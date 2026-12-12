"use client";

import { getCountry } from "@/lib/country";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Calculator, ExternalLink, Landmark, Loader2, Search } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { digits, field, money, primary, SignInGate } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { aiTool } from "@/lib/ai-tool";
import { monthlyPayment, totalCost } from "@/lib/money-plans";
import { cn } from "@/lib/utils";

interface Plan {
  bank: string;
  product: string;
  rate: number;
  months: number[];
  url: string;
}

const TENURES = [3, 6, 12, 24, 36];

export default function InstallmentsPage() {
  return (
    <Suspense>
      <InstallmentsContent />
    </Suspense>
  );
}

function InstallmentsContent() {
  // A product card opens this page with the price filled in.
  const query = useSearchParams();
  const [typedPrice, setPrice] = useState<string | null>(null);
  const [months, setMonths] = useState(12);
  const [rate, setRate] = useState("");
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [checkedAt, setCheckedAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const price = typedPrice ?? digits(query.get("price") ?? "");
  const name = query.get("name")?.slice(0, 120);

  async function search() {
    setBusy(true);
    setError("");
    try {
      const result = await aiTool<{ plans: Plan[]; checkedAt: number }>("rates", {});
      setPlans(result.plans);
      setCheckedAt(result.checkedAt);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const monthly = Number(price) > 0 && rate !== "" ? monthlyPayment(Number(price), Number(rate), months) : 0;
  const total = totalCost(Number(price), Number(rate), months);

  return (
    <PageShell title="Installment Calculator" subtitle="What it costs each month" icon={Calculator}>
      <Card icon={Calculator} title={name || "Price and time"}>
        <input value={price} onChange={(event) => setPrice(digits(event.target.value))} inputMode="numeric" placeholder={`Price (${getCountry().currency})`} aria-label="Price" className={field} />
        <div className="mt-3 flex gap-2" role="group" aria-label="Months">
          {TENURES.map((value) => (
            <button key={value} type="button" aria-pressed={months === value} onClick={() => setMonths(value)} className={cn("h-9 flex-1 rounded-full text-xs font-medium", months === value ? "bg-brand-600 text-white" : "bg-shade-800 text-shade-300")}>{value} mo</button>
          ))}
        </div>
        <label className="mt-3 block text-xs text-shade-400">
          Markup per year (%) — from your bank, or pick one below
          <input value={rate} onChange={(event) => setRate(event.target.value.replace(/[^\d.]/g, "").slice(0, 5))} inputMode="decimal" placeholder="e.g. 30" className={`${field} mt-1`} />
        </label>
        {monthly > 0 && (
          <div className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
            <p className="text-xs text-shade-300">Each month</p>
            <p className="text-xl font-semibold text-white">{money(monthly)}</p>
            <p className="mt-1 text-xs text-shade-300">Total {money(total)} · extra {money(Math.max(0, total - Number(price)))}</p>
          </div>
        )}
      </Card>

      <SignInGate icon={Landmark} title="Sign in to search bank rates">
        <Card icon={Landmark} title="Bank rates from the web" description="The AI searches bank websites. A rate is shown only if the bank's page writes it. Fees and conditions are not included, so confirm with the bank.">
          <Button type="button" onClick={search} disabled={busy} className={primary}>
            {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Search className="mr-1.5 size-4" />}
            {busy ? "Searching banks..." : "Search bank rates"}
          </Button>
          {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
          {plans && !plans.length && <p className="mt-3 text-sm text-shade-400">No confirmed rate was found. Ask your bank and type it above.</p>}
          {plans && plans.length > 0 && <p className="mt-3 text-xs text-shade-500">Searched on {new Date(checkedAt).toLocaleDateString("en-US", { dateStyle: "medium" })}</p>}
          <ul className="mt-3 space-y-2">
            {plans?.map((plan) => {
              // The chosen time, or the bank's longest if it does not offer that.
              const time = !plan.months.length || plan.months.includes(months) ? months : plan.months[plan.months.length - 1];
              return (
                <li key={`${plan.url}-${plan.rate}`} className="rounded-2xl border border-shade-800 p-3">
                  <p className="text-sm font-semibold text-white">{plan.bank}{plan.product && <span className="font-normal text-shade-400"> · {plan.product}</span>}</p>
                  <p className="text-xs text-shade-300">
                    {plan.rate}% a year
                    {Number(price) > 0 && ` · ${money(monthlyPayment(Number(price), plan.rate, time))} × ${time} months`}
                  </p>
                  {plan.months.length > 0 && <p className="text-[11px] text-shade-500">Offers {plan.months.join(", ")} months</p>}
                  <div className="mt-2 flex gap-4 text-xs">
                    <button type="button" onClick={() => { setRate(String(plan.rate)); setMonths(time); }} className="text-brand-300">Use this rate</button>
                    <a href={plan.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-300"><ExternalLink className="size-3" /> Bank page</a>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </SignInGate>
    </PageShell>
  );
}
