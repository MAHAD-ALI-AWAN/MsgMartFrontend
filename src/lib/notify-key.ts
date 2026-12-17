// The Android app's notification key: lets a closed app show the words of a message.
// The phone keeps the private half in its Keystore; the sender locks a short preview for it,
// so the server only ever carries something it cannot read.
import { registerPlugin } from "@capacitor/core";
import { isNativeApp } from "@/lib/native-push";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

export interface LaunchAction {
  url?: string;
  answer?: boolean;
  decline?: boolean;
  from?: string;
  group?: string;
  reply?: string;
  /** A shop's link opened the app: the id of the shop whose chat opens. */
  shop?: string;
}

export interface MsgMartNative {
  notifyKey(): Promise<{ publicKey: string }>;
  setPreview(options: { enabled: boolean }): Promise<void>;
  dismissCall(): Promise<void>;
  getPreview(): Promise<{ enabled: boolean }>;
  audioRoutes(): Promise<{ bluetooth: boolean }>;
  setAudioRoute(options: { route: "earpiece" | "speaker" | "bluetooth"; inCall: boolean; video?: boolean }): Promise<void>;
  takeLaunchAction(): Promise<LaunchAction>;
  fullScreenAllowed(): Promise<{ allowed: boolean }>;
  openFullScreenSettings(): Promise<void>;
  addListener(event: "launchAction", listener: (action: LaunchAction) => void): Promise<{ remove: () => Promise<void> }>;
}

export const MsgMartNativePlugin = registerPlugin<MsgMartNative>("MsgMartNative");

const auth = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` });

/** Hands this phone's public notification key to the server for this chat device. Best effort. */
export async function publishNotifyKey(deviceId: string) {
  if (!isNativeApp()) return;
  try {
    const { publicKey } = await MsgMartNativePlugin.notifyKey();
    await apiFetch("/api/messages/notify-key", { method: "PUT", headers: auth(), body: JSON.stringify({ deviceId, key: publicKey }) });
  } catch {
    // Without it the notification just says "New message".
  }
}

const cache = new Map<number, { at: number; keys: Record<string, CryptoKey> }>();
const FRESH_MS = 5 * 60 * 1000;
const MAX_BYTES = 120;

const fromBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function keysOf(userId: number) {
  const known = cache.get(userId);
  if (known && Date.now() - known.at < FRESH_MS) return known.keys;
  const keys: Record<string, CryptoKey> = {};
  try {
    const response = await apiFetch(`/api/messages/notify-keys/${userId}`, { headers: auth() });
    const data = (await response.json()) as { keys?: Record<string, string> };
    for (const [deviceId, key] of Object.entries(data.keys ?? {})) {
      keys[deviceId] = await crypto.subtle.importKey("spki", fromBase64(key), { name: "RSA-OAEP", hash: "SHA-1" }, false, ["encrypt"]);
    }
  } catch {
    // No previews this time.
  }
  // A phone that has no key yet may get one soon, so an empty answer is not kept long.
  cache.set(userId, { at: Object.keys(keys).length ? Date.now() : Date.now() - FRESH_MS + 15_000, keys });
  return keys;
}

function shorten(text: string) {
  const bytes = new TextEncoder().encode(text.replace(/\s+/g, " ").trim());
  if (bytes.length <= MAX_BYTES) return bytes;
  // Cut on a whole character and say so.
  let end = MAX_BYTES;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
  return new TextEncoder().encode(`${new TextDecoder().decode(bytes.slice(0, end))}…`);
}

/** The text locked for one phone of that person, or undefined when it has no notification key. */
export async function previewFor(userId: number, deviceId: string, text: string | undefined) {
  if (!text) return undefined;
  const key = (await keysOf(userId))[deviceId];
  if (!key) return undefined;
  try {
    return toBase64(new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, shorten(text))));
  } catch {
    return undefined;
  }
}
