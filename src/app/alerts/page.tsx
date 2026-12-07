"use client";

import Link from "next/link";
import { ArrowLeft, Bell, BellRing, Clock, ExternalLink, MessageSquare, PartyPopper, Trash2, TrendingDown } from "lucide-react";
import { NotificationToggle } from "@/components/alerts/NotificationToggle";
import { PriceHistory } from "@/components/chats/PriceHistory";
import { buttonVariants } from "@/components/ui/button";
import type { PriceAlert } from "@/data/chats";
import { useNotifications } from "@/hooks/use-social";
import { useAlerts } from "@/hooks/use-user-data";
import { useIsClient } from "@/lib/local-store";
import { cn } from "@/lib/utils";

const money = (value: number) => `PKR ${value.toLocaleString("en-US")}`;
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
    <article className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 transition-colors hover:border-emerald-500/40">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <BellRing className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold text-white">{alert.productName}</h3>
          {alert.sourceUrl && <p className="mt-0.5 text-xs text-zinc-500">{hostOf(alert.sourceUrl)}</p>}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove alert for ${alert.productName}`}
          className="rounded-lg p-2 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-zinc-950/70 p-3">
          <p className="text-[11px] text-zinc-500">Current price</p>
          <p className="mt-0.5 text-sm font-bold text-white tabular-nums">
            {alert.lastPrice === undefined ? "—" : money(alert.lastPrice)}
          </p>
        </div>
        <div className="rounded-xl bg-emerald-500/10 p-3">
          <p className="text-[11px] text-emerald-400/80">Your target</p>
          <p className="mt-0.5 text-sm font-bold text-emerald-300 tabular-nums">{money(alert.targetPrice)}</p>
        </div>
      </div>

      {gap !== null && (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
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
        <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          <Clock className="size-3" />
          {alert.lastCheckedAt ? `Checked ${when(alert.lastCheckedAt)}` : "Not checked yet"}
        </p>
        {alert.sourceUrl && (
          <a
            href={alert.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-xs font-medium text-emerald-300 hover:text-emerald-200"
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
    <div className="flex min-h-[100dvh] flex-col bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-3 px-3 sm:px-6">
          <Link
            href="/chats"
            aria-label="Back to chats"
            className="flex size-9 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <p className="text-sm font-semibold text-white">Price alerts</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-6 sm:px-6">
        <section className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/15 via-zinc-900 to-zinc-950 p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
              <Bell className="size-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white sm:text-2xl">Your price alerts</h1>
              <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
                Prices are checked once a day. Turn on notifications to hear about drops when the app is closed.
              </p>
            </div>
          </div>
          <NotificationToggle />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
              <p className="text-2xl font-bold text-white tabular-nums">{isClient ? alerts.length : 0}</p>
              <p className="text-xs text-zinc-500">Watching</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
              <p className="text-2xl font-bold text-emerald-300 tabular-nums">{isClient ? drops.length : 0}</p>
              <p className="text-xs text-zinc-500">Price drops</p>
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
                  <div key={drop.id} className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                    <TrendingDown className="mt-0.5 size-5 shrink-0 text-emerald-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm break-words text-zinc-100">
                        {drop.text.replace(/^Price alert: /, "").replace(url ?? "", "").trim()}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">{when(drop.createdAt)}</p>
                    </div>
                    {url && (
                      <a href={url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: "sm" }), "shrink-0 bg-emerald-600 text-white hover:bg-emerald-500")}>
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
            <div className="grid gap-3 sm:grid-cols-2">
              {alerts.map((alert) => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  onRemove={() => setAlerts((prev) => prev.filter((item) => item.id !== alert.id))}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-zinc-800 px-6 py-12 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-zinc-900 text-zinc-500">
                <Bell className="size-7" />
              </div>
              <p className="mt-4 text-sm font-medium text-white">No alerts yet</p>
              <p className="mt-1 max-w-xs text-xs text-zinc-500">
                Search for a product, then tap “Price drop alert” on its card.
              </p>
              <Link href="/chats" className={cn(buttonVariants({ size: "sm" }), "mt-4 bg-emerald-600 text-white hover:bg-emerald-500")}>
                <MessageSquare className="mr-1.5 size-4" />
                Go to chat
              </Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
