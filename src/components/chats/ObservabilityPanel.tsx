"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, Gauge, LineChart, RefreshCw, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { AiObservabilitySnapshot } from "@/data/ai-types";
import { OBSERVABILITY_RESET_EVENT } from "@/lib/events";
import { getAccessToken } from "@/lib/session";
import { cn } from "@/lib/utils";

interface ObservabilityPanelProps {
  compact?: boolean;
  className?: string;
  thresholds?: {
    dominanceLow: number;
    dominanceMedium: number;
    dominanceHigh: number;
  };
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}

export function ObservabilityPanel({ compact, className, thresholds }: ObservabilityPanelProps) {
  const [data, setData] = useState<AiObservabilitySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Compact (in-chat) panel starts collapsed so it doesn't cover the conversation.
  const [open, setOpen] = useState(false);
  const expanded = !compact || open;

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const load = async () => {
      try {
          const query = thresholds
            ? new URLSearchParams({
                dominanceLow: String(thresholds.dominanceLow),
                dominanceMedium: String(thresholds.dominanceMedium),
                dominanceHigh: String(thresholds.dominanceHigh),
              }).toString()
            : "";
          const endpoint = `/api/ai/observability${query ? `?${query}` : ""}`;

          const res = await fetch(endpoint, {
          headers: {
            Authorization: `Bearer ${getAccessToken()}`,
          },
          cache: "no-store",
        });
        const payload = (await res.json().catch(() => ({}))) as Partial<AiObservabilitySnapshot> & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(payload.error ?? "Could not load observability metrics.");
        }

        if (mounted) {
          setData(payload as AiObservabilitySnapshot);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : "Could not load observability metrics.");
        setLoading(false);
      }
    };

    void load();
    timer = setInterval(() => {
      void load();
    }, 20000);

    // Show the cleared numbers right away instead of waiting for the next poll.
    const reload = () => void load();
    window.addEventListener(OBSERVABILITY_RESET_EVENT, reload);

    return () => {
      window.removeEventListener(OBSERVABILITY_RESET_EVENT, reload);
      mounted = false;
      if (timer) clearInterval(timer);
    };
  }, [thresholds?.dominanceLow, thresholds?.dominanceMedium, thresholds?.dominanceHigh]);

  const trendDelta = useMemo(() => {
    const trends = data?.trends ?? [];
    if (trends.length < 2) {
      return null;
    }
    const current = trends[trends.length - 1];
    const previous = trends[trends.length - 2];
    return {
      latencyDelta: current.avgChatLatencyMs - previous.avgChatLatencyMs,
      coverageDelta: current.avgSourceCoverage - previous.avgSourceCoverage,
      dominanceDelta: current.oneStoreDominanceRate - previous.oneStoreDominanceRate,
    };
  }, [data?.trends]);

  const sparkline = useMemo(() => {
    const values = (data?.trends ?? []).map((point) => point.oneStoreDominanceRate);
    if (values.length < 2) return [];
    const max = Math.max(...values, 0.01);
    return values.slice(-20).map((value, index, list) => {
      const height = Math.max(12, Math.round((value / max) * 44));
      const prev = index > 0 ? list[index - 1] : value;
      const rising = value > prev;
      return {
        value,
        height,
        rising,
      };
    });
  }, [data?.trends]);

  if (loading) {
    return (
      <Card className={cn("border-zinc-800 bg-zinc-900/60", className)}>
        <CardContent className="space-y-2 p-3">
          <p className="text-xs text-zinc-500">Loading AI observability...</p>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className={cn("border-zinc-800 bg-zinc-900/60", className)}>
        <CardContent className="space-y-2 p-3">
          <p className="text-xs text-rose-300">{error ?? "Observability not available."}</p>
        </CardContent>
      </Card>
    );
  }

  const topStores = data.stores.slice(0, compact ? 2 : 4);

  const title = (
    <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-zinc-200 uppercase">
      <Gauge className="size-3.5 text-emerald-400" />
      AI Observability
    </p>
  );

  const badge = (
    <Badge
      className={cn(
        "text-[10px]",
        data.dominanceAlert.severity === "high" && "bg-rose-500/15 text-rose-300",
        data.dominanceAlert.severity === "medium" && "bg-amber-500/15 text-amber-300",
        data.dominanceAlert.severity === "low" && "bg-yellow-500/15 text-yellow-300",
        data.dominanceAlert.severity === "none" && "bg-emerald-500/15 text-emerald-300"
      )}
    >
      {data.dominanceAlert.active ? "Diversity Alert" : "Healthy Diversity"}
    </Badge>
  );

  return (
    <Card className={cn("border-zinc-800 bg-zinc-900/60", className)}>
      <CardContent className="space-y-3 p-3">
        {compact ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="flex w-full cursor-pointer items-center justify-between gap-2"
          >
            {title}
            <span className="flex items-center gap-2">
              {badge}
              <ChevronDown
                className={cn("size-4 text-zinc-400 transition-transform", open && "rotate-180")}
              />
            </span>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            {title}
            {badge}
          </div>
        )}

        {expanded && (
          <>
            <p className={cn(
              "text-[11px]",
              data.dominanceAlert.active ? "text-amber-300" : "text-zinc-400"
            )}>
              {data.dominanceAlert.active ? <AlertTriangle className="mr-1 inline size-3" /> : <ShieldCheck className="mr-1 inline size-3" />}
              {data.dominanceAlert.message}
            </p>

            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2">
                <p className="text-zinc-500">Avg latency</p>
                <p className="font-semibold text-zinc-100">{data.avgChatLatencyMs}ms</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2">
                <p className="text-zinc-500">Parse success</p>
                <p className="font-semibold text-zinc-100">{formatPercent(data.parseSuccessRate)}</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2">
                <p className="text-zinc-500">Source coverage</p>
                <p className="font-semibold text-zinc-100">{formatPercent(data.avgSourceCoverage)}</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2">
                <p className="text-zinc-500">One-store rate</p>
                <p className="font-semibold text-zinc-100">{formatPercent(data.oneStoreDominanceRate)}</p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                <LineChart className="size-3" />
                Trend snapshot · {data.trends.length} points · uptime {formatUptime(data.uptimeSeconds)}
              </p>
              {trendDelta && (
                <p className="text-[11px] text-zinc-500">
                  Latency {trendDelta.latencyDelta >= 0 ? "+" : ""}{Math.round(trendDelta.latencyDelta)}ms · Coverage {trendDelta.coverageDelta >= 0 ? "+" : ""}{Math.round(trendDelta.coverageDelta * 100)}% · Dominance {trendDelta.dominanceDelta >= 0 ? "+" : ""}{Math.round(trendDelta.dominanceDelta * 100)}%
                </p>
              )}
              {sparkline.length > 0 && (
                <div className="flex items-end gap-1 rounded-md border border-zinc-800 bg-zinc-950/60 p-2">
                  {sparkline.map((item, index) => (
                    <div
                      key={`${index}-${item.value}`}
                      title={`Dominance ${Math.round(item.value * 100)}%`}
                      className={cn(
                        "w-1.5 rounded-sm",
                        item.rising ? "bg-amber-400/80" : "bg-emerald-400/80"
                      )}
                      style={{ height: `${item.height}px` }}
                    />
                  ))}
                </div>
              )}
            </div>

            {!compact && (
              <div className="space-y-1">
                <p className="text-[11px] text-zinc-400">Top stores</p>
                {topStores.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">No store data yet.</p>
                ) : (
                  topStores.map((store) => (
                    <div key={store.store} className="flex items-center justify-between text-[11px] text-zinc-300">
                      <span className="truncate pr-2">{store.store}</span>
                      <span className="shrink-0 text-zinc-500">seen {store.seen} · conf {store.avgConfidence}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              <RefreshCw className="size-3" />
              Refreshes every 20s · cache {data.enrichCache.size} entries
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
