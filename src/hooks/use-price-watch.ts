import { getCountry } from "@/lib/country";
import { useEffect, useRef } from "react";
import type { PriceAlert } from "@/data/chats";
import { useNotifications, useSettings } from "@/hooks/use-social";
import { useAlerts } from "@/hooks/use-user-data";
import { showNotification } from "@/lib/notify";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

// Store prices change about once a day, so each alert is read once a day.
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
// How often an open page looks for alerts that are due. This makes no request by itself.
const LOOK_EVERY_MS = 60 * 60 * 1000;

const dropText = (alert: PriceAlert, price: number) =>
  `Price alert: ${alert.productName} is now ${getCountry().currency} ${price.toLocaleString("en-US")}, within your ${getCountry().currency} ${alert.targetPrice.toLocaleString("en-US")} target. ${alert.sourceUrl}`;

export interface PriceDrop {
  alertId: string;
  text: string;
}

/**
 * Re-reads the store page of every watched product while the app is open,
 * and reports the ones that reached the wanted price.
 */
export function usePriceWatch(onDrop: (drops: PriceDrop[]) => void) {
  const { alerts, setAlerts } = useAlerts();
  const { addNotification } = useNotifications();
  const { settings } = useSettings();
  const latest = useRef({ alerts, setAlerts, addNotification, onDrop });
  useEffect(() => {
    latest.current = { alerts, setAlerts, addNotification, onDrop };
  });

  const enabled = settings.priceAlerts && alerts.some((alert) => alert.sourceUrl);
  // A newly set alert is checked straight away, then once a day.
  const unchecked = alerts.filter((alert) => alert.sourceUrl && !alert.lastCheckedAt).length;

  // Drops the server found while the app was closed: record them, without notifying twice.
  const pushed = alerts.filter((alert) => alert.pushedPrice !== undefined).length;
  const recorded = useRef(new Set<string>());
  useEffect(() => {
    if (pushed === 0) return;
    const { alerts: current, setAlerts, addNotification, onDrop } = latest.current;
    const drops = current.flatMap((alert): PriceDrop[] =>
      alert.pushedPrice === undefined || recorded.current.has(alert.id) ? [] : [{ alertId: alert.id, text: dropText(alert, alert.pushedPrice) }]
    );
    drops.forEach((drop) => recorded.current.add(drop.alertId));
    setAlerts((prev) => prev.filter((alert) => alert.pushedPrice === undefined));
    drops.forEach((drop) => addNotification({ type: "price", title: "Price drop", text: drop.text }));
    onDrop(drops);
  }, [pushed]);

  const busy = useRef(false);
  useEffect(() => {
    if (!enabled) return;

    const check = async () => {
      const watched = latest.current.alerts
        .filter((alert) => alert.sourceUrl && alert.pushedPrice === undefined)
        .filter((alert) => !alert.lastCheckedAt || Date.now() - Date.parse(alert.lastCheckedAt) >= CHECK_EVERY_MS)
        .slice(0, 20);
      if (watched.length === 0 || busy.current) return;
      busy.current = true;
      try {
        const res = await apiFetch("/api/ai/price-check", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
          body: JSON.stringify({ urls: watched.map((alert) => alert.sourceUrl) }),
        });
        if (!res.ok) return;
        const { prices } = (await res.json()) as { prices: { url: string; price: number; inStock?: boolean }[] };

        const drops = watched.flatMap((alert): PriceDrop[] => {
          const now = prices.find((entry) => entry.url === alert.sourceUrl);
          if (!now || now.inStock === false || now.price > alert.targetPrice) return [];
          return [{ alertId: alert.id, text: dropText(alert, now.price) }];
        });
        const done = new Set(drops.map((drop) => drop.alertId));
        const checked = new Set(watched.map((alert) => alert.id));
        const checkedAt = new Date().toISOString();
        latest.current.setAlerts((prev) =>
          prev
            .filter((alert) => !done.has(alert.id))
            .map((alert) => {
              if (!checked.has(alert.id)) return alert;
              const seen = prices.find((entry) => entry.url === alert.sourceUrl);
              return { ...alert, lastCheckedAt: checkedAt, lastPrice: seen?.price ?? alert.lastPrice };
            })
        );
        if (drops.length === 0) return;
        drops.forEach((drop) => latest.current.addNotification({ type: "price", title: "Price drop", text: drop.text }));
        latest.current.onDrop(drops);
        drops.forEach((drop) =>
          void showNotification("Price drop", drop.text.replace(/^Price alert: | https?:\/\/\S+$/g, ""), "/alerts")
        );
      } catch {
        // Best-effort: the next round tries again.
      } finally {
        busy.current = false;
      }
    };

    void check();
    const timer = setInterval(() => void check(), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [enabled, unchecked]);
}
