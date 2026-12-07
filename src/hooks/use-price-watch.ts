import { useEffect, useRef } from "react";
import { useNotifications, useSettings } from "@/hooks/use-social";
import { useAlerts } from "@/hooks/use-user-data";
import { getAccessToken } from "@/lib/session";

// Store prices change about once a day, so each alert is read once a day.
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
// How often an open page looks for alerts that are due. This makes no request by itself.
const LOOK_EVERY_MS = 60 * 60 * 1000;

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

  const busy = useRef(false);
  useEffect(() => {
    if (!enabled) return;

    const check = async () => {
      const watched = latest.current.alerts
        .filter((alert) => alert.sourceUrl)
        .filter((alert) => !alert.lastCheckedAt || Date.now() - Date.parse(alert.lastCheckedAt) >= CHECK_EVERY_MS)
        .slice(0, 20);
      if (watched.length === 0 || busy.current) return;
      busy.current = true;
      try {
        const res = await fetch("/api/ai/price-check", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
          body: JSON.stringify({ urls: watched.map((alert) => alert.sourceUrl) }),
        });
        if (!res.ok) return;
        const { prices } = (await res.json()) as { prices: { url: string; price: number; inStock?: boolean }[] };

        const drops = watched.flatMap((alert): PriceDrop[] => {
          const now = prices.find((entry) => entry.url === alert.sourceUrl);
          if (!now || now.inStock === false || now.price > alert.targetPrice) return [];
          const text = `Price alert: ${alert.productName} is now PKR ${now.price.toLocaleString("en-US")}, within your PKR ${alert.targetPrice.toLocaleString("en-US")} target. ${alert.sourceUrl}`;
          return [{ alertId: alert.id, text }];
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
