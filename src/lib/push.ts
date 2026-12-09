// Keeps the server's copy of the alerts, so drops are pushed while the app is closed.
import type { PriceAlert } from "@/data/chats";
import { notifyPermission } from "@/lib/notify";
import { isNativeApp, registerNativePush, stopNativePush } from "@/lib/native-push";
import { getAccessToken } from "@/lib/session";

function call(path: string, method: string, token: string, body?: unknown) {
  return fetch(`/api/push/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/** Tells the server where to push for this buyer. False when push is off or not allowed. */
export async function registerPush(): Promise<boolean> {
  const token = getAccessToken();
  if (token && isNativeApp()) return registerNativePush();
  if (!token || notifyPermission() !== "granted" || !("PushManager" in window)) return false;
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const res = await call("key", "GET", token);
    if (!res.ok) return false;
    const { key } = (await res.json()) as { key: string };
    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  }
  const { endpoint, keys } = subscription.toJSON();
  return (await call("subscribe", "POST", token, { endpoint, p256dh: keys?.p256dh, auth: keys?.auth })).ok;
}

/** Registers this device and sends what to watch. Returns the drops already pushed. */
export async function syncPush(alerts: PriceAlert[]): Promise<{ url: string; price: number }[]> {
  const token = getAccessToken();
  if (!token || !(await registerPush())) return [];

  const res = await call("alerts", "PUT", token, {
    alerts: alerts
      .filter((alert) => alert.sourceUrl)
      .slice(0, 20)
      .map((alert) => ({
        url: alert.sourceUrl,
        productName: alert.productName.slice(0, 250),
        targetPrice: Math.round(alert.targetPrice),
      })),
  });
  if (!res.ok) return [];
  return ((await res.json()) as { dropped: { url: string; price: number }[] }).dropped;
}

/** Called on logout, so this device stops getting that buyer's alerts. */
export async function stopPush() {
  if (isNativeApp()) return stopNativePush();
  const token = getAccessToken();
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  if (token) await call("subscribe", "DELETE", token, { endpoint: subscription.endpoint }).catch(() => undefined);
  await subscription.unsubscribe();
}
