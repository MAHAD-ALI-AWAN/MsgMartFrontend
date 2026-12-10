"use client";

import { useEffect, useReducer } from "react";
import { useRouter } from "next/navigation";
import { useSettings } from "@/hooks/use-social";
import { useAlerts } from "@/hooks/use-user-data";
import { useIsClient } from "@/lib/local-store";
import { NOTIFY_CHANGED } from "@/lib/notify";
import { setNotificationNavigator, startNativePush } from "@/lib/native-push";
import { syncPush } from "@/lib/push";
import { useSession } from "@/lib/session";

/** Registers the service worker and keeps the server's alert list up to date. */
export function ServiceWorker() {
  const isClient = useIsClient();
  const router = useRouter();
  const session = useSession();
  const { settings } = useSettings();
  const { alerts, setAlerts } = useAlerts();
  const [permissionChanges, onPermission] = useReducer((count: number) => count + 1, 0);
  const watching = settings.priceAlerts ? alerts : [];
  // Only what the server watches, so a price check does not sync again.
  const signature = JSON.stringify(watching.map((alert) => [alert.sourceUrl, alert.targetPrice]));

  useEffect(() => {
    setNotificationNavigator((path) => router.push(path));
    void startNativePush();
    navigator.serviceWorker?.register("/sw.js").catch(() => undefined);
    window.addEventListener(NOTIFY_CHANGED, onPermission);
    return () => window.removeEventListener(NOTIFY_CHANGED, onPermission);
  }, [router]);

  useEffect(() => {
    if (!isClient || !session) return;
    syncPush(watching)
      .then((dropped) => {
        if (dropped.length === 0) return;
        setAlerts((prev) =>
          prev.map((alert) => {
            const drop = dropped.find((entry) => entry.url === alert.sourceUrl);
            return drop ? { ...alert, lastPrice: drop.price, pushedPrice: drop.price } : alert;
          })
        );
      })
      .catch(() => undefined);
    // The signature stands for the alert list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient, session?.phone, signature, permissionChanges]);

  return null;
}
