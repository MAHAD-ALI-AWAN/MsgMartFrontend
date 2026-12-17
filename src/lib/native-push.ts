// Notifications inside the Android app go through Firebase (the browser's web push does not work in it).
import { Capacitor } from "@capacitor/core";
import type { LaunchAction } from "@/lib/notify-key";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

const TOKEN_KEY = "msgmart:fcm-token";
const PERMISSION_KEY = "msgmart:native-push";

export const isNativeApp = () => typeof window !== "undefined" && Capacitor.isNativePlatform();

/** What the phone said last time, so the settings screens can read it without waiting. */
export const nativePermission = () => (localStorage.getItem(PERMISSION_KEY) as "granted" | "denied" | null) ?? "default";

function send(method: "POST" | "DELETE", token: string) {
  return apiFetch("/api/push/device", {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
    body: JSON.stringify({ token }),
  });
}

let started: Promise<void> | undefined;
let navigate: ((path: string) => void) | undefined;

/** How a tapped notification changes pages. */
export function setNotificationNavigator(go: (path: string) => void) {
  navigate = go;
}

/**
 * Opens a page of the app without reloading: a reload inside the Android app always lands on the
 * start page, which goes on to the chats.
 */
function openPage(url: string | undefined) {
  if (!url?.startsWith("/")) return;
  // The app's pages are folders, so the address ends with a slash.
  const target = url.replace(/\/?$/, "/");
  // Already there: nothing to do (and the call that is ringing stays).
  if (window.location.pathname !== target) navigate?.(target);
}

/** Listens for Firebase's token and for taps on a notification. Safe to call again. */
export function startNativePush() {
  if (!isNativeApp()) return Promise.resolve();
  started ??= (async () => {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    await PushNotifications.addListener("registration", ({ value }) => {
      localStorage.setItem(TOKEN_KEY, value);
      if (getAccessToken()) void send("POST", value).catch(() => undefined);
    });
    await PushNotifications.addListener("registrationError", ({ error }) => console.warn("Push registration failed:", error));
    // Back in the app: send the token again (the last try may have failed, or notifications were
    // just allowed in the phone's settings).
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void refreshNativePush().catch(() => undefined);
    });
    // A chat or call notification built by the app itself opens the right page when tapped.
    const open = ({ url, decline, answer, from, group, reply, shop }: LaunchAction) => {
      // A shop's link or QR poster: its chat opens once the shops are listed, or at once when the chats are showing.
      if (shop && Number(shop) > 0) {
        sessionStorage.setItem("msgmart:open-thread", `shop-${Number(shop)}`);
        window.dispatchEvent(new CustomEvent("msgmart:open-shop", { detail: Number(shop) }));
      }
      // The call page says no (or yes) for the person as soon as the call shows up.
      if (decline) sessionStorage.setItem("msgmart:decline-call", String(Date.now()));
      if (answer) sessionStorage.setItem("msgmart:answer-call", String(Date.now()));
      // An answer typed into a notification is sent once messaging is ready.
      if (reply) sessionStorage.setItem("msgmart:reply", JSON.stringify({ from: Number(from) || undefined, group, text: reply }));
      openPage(url);
    };
    const { MsgMartNativePlugin } = await import("@/lib/notify-key");
    await MsgMartNativePlugin.addListener("launchAction", open);
    void MsgMartNativePlugin.takeLaunchAction().then(open).catch(() => undefined);
    await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      openPage((notification.data as { url?: string } | undefined)?.url);
    });
  })();
  return started;
}

/** Registers again without asking anything, when signed in and already allowed. */
async function refreshNativePush() {
  if (!getAccessToken()) return;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const { receive } = await PushNotifications.checkPermissions();
  if (receive !== "granted") return;
  localStorage.setItem(PERMISSION_KEY, "granted");
  await PushNotifications.register();
}

/** Asks the phone's permission once, then gives this phone's token to the server. False when not allowed. */
export async function registerNativePush(): Promise<boolean> {
  await startNativePush();
  const { PushNotifications } = await import("@capacitor/push-notifications");
  let { receive } = await PushNotifications.checkPermissions();
  if (receive === "prompt" || receive === "prompt-with-rationale") receive = (await PushNotifications.requestPermissions()).receive;
  localStorage.setItem(PERMISSION_KEY, receive === "granted" ? "granted" : "denied");
  if (receive !== "granted") return false;
  // The token arrives through the listener above.
  await PushNotifications.register();
  return true;
}

/** Called on logout: this phone stops getting that buyer's notifications. */
export async function stopNativePush() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && getAccessToken()) await send("DELETE", token).catch(() => undefined);
  // Firebase forgets this phone's token too, which also works when the session has already ended.
  const { PushNotifications } = await import("@capacitor/push-notifications");
  await PushNotifications.unregister().catch(() => undefined);
  localStorage.removeItem(TOKEN_KEY);
  return token ?? undefined;
}
