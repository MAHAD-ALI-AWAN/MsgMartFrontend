// Phone and desktop notifications. They need HTTPS (or localhost) and the buyer's permission.

export const NOTIFY_CHANGED = "msgmart:notify-changed";

export type NotifyPermission = NotificationPermission | "unsupported";

export function notifyPermission(): NotifyPermission {
  return typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";
}

/** Browsers only show the question after a tap, so call this from a click. */
export async function askToNotify(): Promise<NotifyPermission> {
  if (notifyPermission() !== "default") return notifyPermission();
  const answer = await Notification.requestPermission();
  window.dispatchEvent(new Event(NOTIFY_CHANGED));
  return answer;
}

export async function showNotification(title: string, body: string, url = "/chats") {
  if (notifyPermission() !== "granted") return;
  const options = { body, icon: "/icon-192.png", data: { url } };
  try {
    // Phones only allow notifications through a service worker.
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // The message is still in the chat.
  }
}
