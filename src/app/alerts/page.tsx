"use client";

import { getCountry } from "@/lib/country";
import Link from "next/link";
import { Bell, BellRing, Clock, ExternalLink, MessageSquare, PartyPopper, Trash2, TrendingDown } from "lucide-react";
import { EmptyState, PageShell } from "@/components/PageShell";
import { NotificationToggle } from "@/components/alerts/NotificationToggle";
import { PriceHistory } from "@/components/chats/PriceHistory";
import { buttonVariants } from "@/components/ui/button";
import type { PriceAlert } from "@/data/chats";
import { useNotifications } from "@/hooks/use-social";
import { useAlerts } from "@/hooks/use-user-data";
import { useIsClient } from "@/lib/local-store";
import { cn } from "@/lib/utils";

const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Store";
  }
}

function AlertCard({ alert, onRemove }: { alert: PriceAlert; onRemove: () => void }) {
  const gap = alert.lastPrice === undefined ? null : alert.lastPrice - alert.targetPrice;
  // How close today's price is to the target; full once it is reached.
  const progress = alert.lastPrice ? Math.min(100, Math.round((alert.targetPrice / alert.lastPrice) * 100)) : 0;

  return (
    <article className="flex flex-col rounded-3xl border border-shade-800 bg-shade-900/70 p-5 transition hover:border-brand-500/40 hover:shadow-lg hover:shadow-brand-500/5">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-400">
          <BellRing className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold text-white">{alert.productName}</h3>
          {alert.sourceUrl && <p className="mt-0.5 text-xs text-shade-500">{hostOf(alert.sourceUrl)}</p>}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove alert for ${alert.productName}`}
          className="rounded-lg p-2 text-shade-500 hover:bg-rose-500/10 hover:text-rose-400"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-shade-950/60 p-3">
          <p className="text-[11px] text-shade-500">Current price</p>
          <p className="mt-0.5 text-sm font-bold text-white tabular-nums">
            {alert.lastPrice === undefined ? "—" : money(alert.lastPrice)}
          </p>
        </div>
        <div className="rounded-2xl bg-brand-500/10 p-3 ring-1 ring-brand-500/20">
          <p className="text-[11px] text-brand-400/80">Your target</p>
          <p className="mt-0.5 text-sm font-bold text-brand-300 tabular-nums">{money(alert.targetPrice)}</p>
        </div>
      </div>

      {gap !== null && (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-shade-800">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-shade-400">
            {gap > 0 ? `${money(gap)} more to drop` : "Target reached"}
          </p>
        </div>
      )}

      {alert.sourceUrl && (
        <div className="mt-3">
          <PriceHistory url={alert.sourceUrl} />
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <p className="flex items-center gap-1.5 text-[11px] text-shade-500">
          <Clock className="size-3" />
          {alert.lastCheckedAt ? `Checked ${when(alert.lastCheckedAt)}` : "Not checked yet"}
        </p>
        {alert.sourceUrl && (
          <a
            href={alert.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-xs font-medium text-brand-300 hover:text-brand-200"
          >
            Open store
            <ExternalLink className="size-3" />
          </a>
        )}
      </div>
    </article>
  );
}

export default function AlertsPage() {
  const isClient = useIsClient();
  const { alerts, setAlerts } = useAlerts();
  const { notifications } = useNotifications();
  const drops = notifications.filter((item) => item.type === "price");

  return (
    <PageShell title="Price alerts" subtitle="We tell you when prices drop" icon={Bell} width="max-w-5xl">
        <section className="relative overflow-hidden rounded-3xl border border-brand-500/25 bg-gradient-to-br from-brand-600/30 via-shade-900 to-shade-950 p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-12 -right-12 size-48 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-500/20 text-brand-200 ring-1 ring-brand-400/30">
              <Bell className="size-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white sm:text-2xl">Your price alerts</h1>
              <p className="mt-0.5 text-xs text-shade-400 sm:text-sm">
                Prices are checked once a day. Turn on notifications to hear about drops when the app is closed.
              </p>
            </div>
          </div>
          <NotificationToggle />
          <div className="relative mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-shade-800 bg-shade-950/60 p-4">
              <p className="text-2xl font-bold text-white tabular-nums">{isClient ? alerts.length : 0}</p>
              <p className="text-xs text-shade-500">Watching</p>
            </div>
            <div className="rounded-2xl border border-shade-800 bg-shade-950/60 p-4">
              <p className="text-2xl font-bold text-brand-300 tabular-nums">{isClient ? drops.length : 0}</p>
              <p className="text-xs text-shade-500">Price drops</p>
            </div>
          </div>
        </section>

        {isClient && drops.length > 0 && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <PartyPopper className="size-4 text-amber-400" />
              Price dropped
            </h2>
            <div className="space-y-2">
              {drops.map((drop) => {
                const url = drop.text.match(/https?:\/\/\S+/)?.[0];
                return (
                  <div key={drop.id} className="flex items-start gap-3 rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                    <TrendingDown className="mt-0.5 size-5 shrink-0 text-emerald-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm break-words text-shade-100">
                        {drop.text.replace(/^Price alert: /, "").replace(url ?? "", "").trim()}
                      </p>
                      <p className="mt-1 text-[11px] text-shade-500">{when(drop.createdAt)}</p>
                    </div>
                    {url && (
                      <a href={url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: "sm" }), "shrink-0 rounded-full bg-brand-600 text-white hover:bg-brand-500")}>
                        Buy
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-sm font-semibold text-white">Watching</h2>
          {isClient && alerts.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {alerts.map((alert) => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  onRemove={() => setAlerts((prev) => prev.filter((item) => item.id !== alert.id))}
                />
              ))}
            </div>
          ) : (
            <EmptyState icon={Bell} title="No alerts yet" text="Search for a product in the chat, then tap “Price drop alert” on its card.">
              <Link href="/chats" className={cn(buttonVariants(), "mt-5 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500")}>
                <MessageSquare className="size-4" />
                Go to chat
              </Link>
            </EmptyState>
          )}
        </section>
    </PageShell>
  );
}
