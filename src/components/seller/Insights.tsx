"use client";

import { useEffect, useState } from "react";
import { Loader2, TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "@/components/PageShell";
import { sellerApi, type ShopInsights } from "@/lib/seller";
import { money } from "@/lib/store";
import { cn } from "@/lib/utils";

const RANGES = [{ days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: 90, label: "90 days" }];
const STATUS_COLOUR: Record<string, string> = { delivered: "bg-emerald-500", "on the way": "bg-sky-500", "to pack or ship": "bg-amber-500", returned: "bg-rose-400", cancelled: "bg-shade-600" };

const short = (value: number) => (value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}k` : String(value));

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[11px] text-shade-500">no earlier figure</span>;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-medium", up ? "text-emerald-300" : "text-rose-300")}><Icon className="size-3" />{up ? "+" : ""}{value}% vs before</span>;
}

/** Sales as bars (or, over a long stretch, as an area) with the busiest day marked. */
function SalesChart({ days }: { days: ShopInsights["days"] }) {
  const most = Math.max(1, ...days.map((day) => day.sales));
  const W = 320;
  const H = 120;
  const step = W / days.length;
  const best = days.reduce((top, day, index) => (day.sales > days[top].sales ? index : top), 0);
  const label = (day: string) => new Date(`${day}T00:00`).toLocaleDateString("en-US", days.length <= 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
  const ticks = days.length <= 7 ? days.map((_, i) => i) : [0, Math.floor(days.length / 2), days.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full" role="img" aria-label="Sales for each day">
      {[0.25, 0.5, 0.75, 1].map((part) => <line key={part} x1="0" x2={W} y1={H - H * part} y2={H - H * part} className="stroke-shade-800" strokeWidth="1" />)}
      {days.map((day, index) => {
        const height = day.sales ? Math.max(3, (day.sales / most) * (H - 14)) : 1.5;
        return (
          <g key={day.day}>
            <title>{`${label(day.day)}: ${day.orders} order${day.orders === 1 ? "" : "s"}, ${money(day.sales)}`}</title>
            <rect x={index * step + step * 0.15} y={H - height} width={Math.max(1.5, step * 0.7)} height={height} rx={Math.min(3, step * 0.3)} className={index === best && day.sales ? "fill-brand-400" : "fill-brand-600"} />
          </g>
        );
      })}
      {days[best]?.sales > 0 && <text x={Math.min(W - 2, Math.max(2, best * step + step / 2))} y={H - (days[best].sales / most) * (H - 14) - 4} textAnchor={best > days.length * 0.8 ? "end" : best < days.length * 0.2 ? "start" : "middle"} className="fill-brand-200 text-[9px]">{short(days[best].sales)}</text>}
      {ticks.map((i) => <text key={i} x={i * step + step / 2} y={H + 13} textAnchor={i === 0 && days.length > 7 ? "start" : i === days.length - 1 && days.length > 7 ? "end" : "middle"} className="fill-shade-500 text-[9px]">{label(days[i].day)}</text>)}
    </svg>
  );
}

function Bars({ rows, colour = "bg-brand-500", format }: { rows: Array<{ name: string; value: number; note?: string }>; colour?: string; format?: (value: number) => string }) {
  const most = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.name} className="text-xs">
          <div className="mb-0.5 flex justify-between gap-2"><span className="truncate text-shade-200">{row.name}</span><span className="shrink-0 text-shade-400">{row.note ?? (format ? format(row.value) : row.value)}</span></div>
          <div className="h-2 rounded-full bg-shade-800"><div className={cn("h-2 rounded-full", colour)} style={{ width: `${Math.max(2, (row.value / most) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Insights() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<ShopInsights | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    sellerApi<ShopInsights>(`insights?days=${days}`).then((next) => { if (live) setData(next); }, (problem: Error) => { if (live) setError(problem.message); });
    return () => { live = false; };
  }, [days]);

  const picker = (
    <div className="flex gap-1 rounded-full bg-shade-900 p-1" role="tablist" aria-label="Period">
      {RANGES.map((range) => <button key={range.days} type="button" role="tab" aria-selected={days === range.days} onClick={() => { setError(""); setDays(range.days); }} className={cn("rounded-full px-3 py-1 text-xs font-medium", days === range.days ? "bg-brand-600 text-white" : "text-shade-300")}>{range.label}</button>)}
    </div>
  );
  if (error) return <p role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>;
  if (!data) return <Loader2 className="size-5 animate-spin text-shade-400" aria-label="Loading" />;
  const none = data.totals.orders === 0;
  const total = data.payment.cash + data.payment.card;
  const statusTotal = data.status.reduce((sum, row) => sum + row.orders, 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">How your shop is doing</h2>{picker}</div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-shade-800 bg-shade-900/70 p-4"><p className="text-xs text-shade-400">Sales</p><p className="mt-1 text-xl font-semibold text-white">{money(data.totals.sales)}</p><Change value={data.totals.salesChange} /></div>
        <div className="rounded-3xl border border-shade-800 bg-shade-900/70 p-4"><p className="text-xs text-shade-400">Orders</p><p className="mt-1 text-xl font-semibold text-white">{data.totals.orders}</p><Change value={data.totals.ordersChange} /></div>
        <div className="rounded-3xl border border-shade-800 bg-shade-900/70 p-4"><p className="text-xs text-shade-400">Average order</p><p className="mt-1 text-xl font-semibold text-white">{money(data.totals.average)}</p></div>
        <div className="rounded-3xl border border-shade-800 bg-shade-900/70 p-4"><p className="text-xs text-shade-400">Buyers who came back</p><p className="mt-1 text-xl font-semibold text-white">{data.buyers.total ? `${Math.round((data.buyers.repeat / data.buyers.total) * 100)}%` : "0%"}</p><span className="text-[11px] text-shade-500">{data.buyers.repeat} of {data.buyers.total} buyer{data.buyers.total === 1 ? "" : "s"}</span></div>
      </div>
      <Card title="Sales each day" description="The brightest bar is your best day. Touch a bar for its figures.">
        {none ? <p className="text-xs text-shade-500">No orders in this period yet.</p> : <SalesChart days={data.days} />}
      </Card>
      {!none && (
        <>
          <Card title="Best sellers" description="By money made, not cancelled or returned.">
            {data.topProducts.length === 0 ? <p className="text-xs text-shade-500">Nothing sold yet.</p> : <Bars rows={data.topProducts.map((product) => ({ name: product.name, value: product.sales, note: `${product.qty} sold · ${money(product.sales)}` }))} />}
          </Card>
          <Card title="Where your orders are">
            <div className="flex h-3 overflow-hidden rounded-full bg-shade-800">{data.status.map((row) => <div key={row.name} className={STATUS_COLOUR[row.name] ?? "bg-shade-500"} style={{ width: `${(row.orders / statusTotal) * 100}%` }} title={`${row.name}: ${row.orders}`} />)}</div>
            <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">{data.status.map((row) => <li key={row.name} className="flex items-center gap-1.5 text-shade-300"><span className={cn("size-2 rounded-full", STATUS_COLOUR[row.name] ?? "bg-shade-500")} />{row.name}<b className="ml-auto text-white">{row.orders}</b></li>)}</ul>
          </Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card title="Cash or card">
              <div className="flex h-3 overflow-hidden rounded-full bg-shade-800"><div className="bg-amber-500" style={{ width: `${total ? (data.payment.cash / total) * 100 : 0}%` }} /><div className="bg-sky-500" style={{ width: `${total ? (data.payment.card / total) * 100 : 0}%` }} /></div>
              <p className="mt-2 flex justify-between text-xs text-shade-300"><span><span className="mr-1 inline-block size-2 rounded-full bg-amber-500" />Cash on delivery <b className="text-white">{data.payment.cash}</b></span><span><span className="mr-1 inline-block size-2 rounded-full bg-sky-500" />Card <b className="text-white">{data.payment.card}</b></span></p>
            </Card>
            <Card title="Busiest days of the week">
              <Bars rows={data.weekdays.map((day) => ({ name: day.name, value: day.orders }))} colour="bg-brand-400" />
            </Card>
          </div>
          {data.cities.length > 0 && <Card title="Where buyers are" description="Cities your orders go to."><Bars rows={data.cities.map((city) => ({ name: city.name, value: city.orders, note: `${city.orders} order${city.orders === 1 ? "" : "s"}` }))} colour="bg-emerald-500" /></Card>}
        </>
      )}
    </div>
  );
}
