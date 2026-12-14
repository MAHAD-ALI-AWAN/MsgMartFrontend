import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatThreadItem } from "@/data/chats";
import { messagesApi } from "@/lib/e2ee/api";
import { applyIncoming, type Effects } from "@/lib/e2ee/apply";
import type { Api, SecureMessenger, SecureText, SendOptions } from "@/lib/e2ee/engine";
import { noteServerTime } from "@/hooks/use-call";
import { isSaved, readStored, writeStored } from "@/lib/local-store";
import { showNotification } from "@/lib/notify";
import { publishNotifyKey } from "@/lib/notify-key";
import { clearSession, LINK_KEY, storeKey, useSession, userKeyOf } from "@/lib/session";

export type SecureStatus =
  | "signed-out"
  | "starting"
  | "ready"
  /** Another tab of this browser is handling messages. */
  | "other-tab"
  /** Waiting for one of my linked devices to let this one in. */
  | "pending"
  /** This device was removed from the account. */
  | "removed"
  | "error";

export interface LinkedDevice {
  deviceId: string;
  approved: boolean;
  label: string;
  /** Left by a waiting device that scanned one of my one-time codes. */
  linkProof?: string;
  deviceKeys: { keys?: Record<string, string> };
}

interface Me {
  userId: number;
  devices: LinkedDevice[];
}

/** Six digits both screens show while linking, so the right device is approved. */
export async function linkCode(identityKey: string) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identityKey)));
  return String(hash.slice(0, 4).reduce((total, byte) => total * 256 + byte, 0) % 1_000_000).padStart(6, "0");
}

const LINK_PREFIX = "MSGMART-LINK:";

/** What a waiting device shows as a QR code: its id and its identity key. */
export function linkQr(deviceId: string, identityKey: string) {
  return `${LINK_PREFIX}${deviceId}:${identityKey}`;
}

export function parseLinkQr(text: string): { deviceId: string; identityKey: string } | null {
  const match = new RegExp(`^${LINK_PREFIX}([A-Za-z0-9]{8,64}):([A-Za-z0-9+/=]{20,100})$`).exec(text.trim());
  return match ? { deviceId: match[1], identityKey: match[2] } : null;
}

const INVITE_PREFIX = "MSGMART-INVITE:";
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** A linked device shows this one-time secret; a new device scans it. */
export function newInvite() {
  return `${INVITE_PREFIX}${base64url(crypto.getRandomValues(new Uint8Array(32)))}`;
}

export const isInviteQr = (text: string) => /^MSGMART-INVITE:[A-Za-z0-9_-]{43}$/.test(text.trim());

/** Proves a device saw the code, tied to that device's own keys. Only the code's owner can check it. */
export async function linkProof(invite: string, deviceId: string, identityKey: string) {
  const secret = new TextEncoder().encode(invite.trim().slice(INVITE_PREFIX.length));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`msgmart-link-proof:${deviceId}:${identityKey}`));
  return base64url(new Uint8Array(mac));
}

/** What a new device sends to sign in with a scanned code. The code itself never leaves the two devices. */
export async function inviteLoginToken(invite: string) {
  const secret = new TextEncoder().encode(invite.trim().slice(INVITE_PREFIX.length));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("msgmart-link-login"))));
}

/** The code scanned on the login screen, kept until this device has registered and can answer it. */
export const SCANNED_INVITE_KEY = "msgmart:scanned-invite";

const identityOf = (device: LinkedDevice) => device.deviceKeys.keys?.[`curve25519:${device.deviceId}`] ?? "";

function deviceLabel() {
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : "Safari";
  const system = /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iPhone" : /Windows/.test(agent) ? "Windows" : /Mac/.test(agent) ? "Mac" : "Linux";
  return `${browser} on ${system}`;
}

// A short rest between rounds that brought nothing, so errors do not spin.
const REST_MS = 1000;
const RETRY_MS = 3000;
const TYPING_MS = 6000;
const TYPING_EVERY_MS = 4000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const newEvent = () => ({ id: crypto.randomUUID(), sentAt: new Date().toISOString() });
/** The server ended this login, for example because this device was logged out from another. */
const signedOut = (error: unknown) => error instanceof Error && error.message === "Session expired";

const api: Api = async <T>(path: string, body?: unknown) => {
  const result = await messagesApi<T>(path, body);
  if (path.startsWith("inbox")) noteServerTime((result as { now?: string }).now);
  return result;
};

/**
 * Runs end-to-end encrypted messaging while the app is open: keeps this
 * device's keys, decrypts what arrives and encrypts what is sent.
 */
export function useSecureChat(
  setThreads: (update: (prev: ChatThreadItem[]) => ChatThreadItem[]) => void,
  openThreadId: string,
  onEffects: (effects: Effects) => void
) {
  const session = useSession();
  const userKey = userKeyOf(session);
  const signedIn = Boolean(session?.accessToken);
  const [status, setStatus] = useState<SecureStatus>("starting");
  const [attempt, setAttempt] = useState(0);
  const messenger = useRef<SecureMessenger | null>(null);
  const [code, setCode] = useState("");
  /** While waiting to be linked: what the QR code holds. */
  const [qr, setQr] = useState("");
  /** While waiting to be linked: this device, for answering a scanned code. */
  const waitingAs = useRef<{ deviceId: string; identityKey: string } | null>(null);
  const latest = useRef({ setThreads, openThreadId, onEffects });
  useEffect(() => {
    latest.current = { setThreads, openThreadId, onEffects };
  });
  const [myId, setMyId] = useState(0);
  /** New messages did not fit in this browser's storage. */
  const [storageFull, setStorageFull] = useState(false);
  /** Until when each person counts as typing. */
  const [typing, setTyping] = useState<Record<number, boolean>>({});
  const typingTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const typingSentAt = useRef(new Map<number, number>());

  const showTyping = useCallback((peerId: number, on: boolean) => {
    clearTimeout(typingTimers.current.get(peerId));
    setTyping((prev) => ({ ...prev, [peerId]: on }));
    if (on) typingTimers.current.set(peerId, setTimeout(() => setTyping((prev) => ({ ...prev, [peerId]: false })), TYPING_MS));
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    const stop = new AbortController();
    // Waiting for the lock means another tab is using these keys.
    const waiting = setTimeout(() => setStatus("other-tab"), 2000);

    const run = async (release: () => void) => {
      const sdk = await import("@matrix-org/matrix-sdk-crypto-wasm");
      const { SecureMessenger } = await import("@/lib/e2ee/engine");
      await sdk.initAsync();

      const me = await messagesApi<Me>("me");
      const deviceKey = storeKey(userKey, "device");
      let deviceId = readStored<string>(deviceKey, "");
      const open = (id: string) =>
        SecureMessenger.open({ sdk, api, userId: me.userId, deviceId: id, storeName: `msgmart-e2ee-${userKey}-${id}`, label: deviceLabel(), link: readStored<boolean>(LINK_KEY, false) });
      const freshId = () => crypto.randomUUID().replace(/-/g, "").toUpperCase();

      // Keys are never reused under a new name, nor a name with new keys.
      const mine = me.devices.find((device) => device.deviceId === deviceId);
      let client: SecureMessenger | null = mine ? await open(deviceId) : null;
      if (client && mine!.deviceKeys.keys?.[`curve25519:${deviceId}`] !== client.identityKey) {
        client.close();
        client = null;
      }
      if (!client) {
        deviceId = freshId();
        writeStored(deviceKey, deviceId);
        client = await open(deviceId);
      }
      await client.register();

      // A further device waits here until a linked one approves it.
      for (let first = true; !stop.signal.aborted; ) {
        let list: LinkedDevice[];
        try {
          list = (await messagesApi<Me>("me")).devices;
        } catch (error) {
          if (signedOut(error)) throw error;
          // A dropped connection must not end the wait.
          await sleep(RETRY_MS);
          continue;
        }
        const here = list.find((device) => device.deviceId === deviceId);
        if (here?.approved) break;
        if (!here && !first) {
          setStatus("removed");
          client.close();
          release();
          return;
        }
        setCode(await linkCode(client.identityKey));
        setQr(linkQr(deviceId, client.identityKey));
        waitingAs.current = { deviceId, identityKey: client.identityKey };
        setStatus("pending");
        // Scanned at sign-in: answer it now, so the linked device that shows it approves this one.
        const scannedInvite = sessionStorage.getItem(SCANNED_INVITE_KEY);
        if (scannedInvite && isInviteQr(scannedInvite)) {
          sessionStorage.removeItem(SCANNED_INVITE_KEY);
          await messagesApi(`devices/${deviceId}`, { action: "proof", proof: await linkProof(scannedInvite, deviceId, client.identityKey) }).catch(() => undefined);
        }
        first = false;
        await sleep(RETRY_MS);
      }
      if (stop.signal.aborted) {
        client.close();
        release();
        return;
      }
      // Linked (or let in): the choice made at sign-in is spent.
      writeStored(LINK_KEY, false);
      messenger.current = client;
      setMyId(me.userId);
      setStatus("ready");
      // Every start, so a phone that updated the app also gets its notification key onto the server.
      void publishNotifyKey(deviceId);

      // Shown but not saved, because storage is full. The server keeps them until they are.
      const held = new Set<number>();
      const threadsKey = storeKey(userKey, "threads");
      const ackSaved = async () => {
        const saved = isSaved(threadsKey);
        setStorageFull(!saved);
        if (!saved || held.size === 0) return;
        await client.ack([...held]);
        held.clear();
      };
      const round = async () => {
        const inbox = await client.receive();
        if (inbox.replaced) {
          setStatus("removed");
          return false;
        }
        // A held message comes again, and cannot be decrypted a second time.
        const messages = inbox.messages.filter((item) => !held.has(item.envelopeId));
        if (messages.length === 0) {
          if (held.size) {
            // Space may have been freed since.
            latest.current.setThreads((prev) => prev);
            await ackSaved();
          }
          return true;
        }
        // Saved before the server is told it may delete them.
        let effects: Effects | undefined;
        latest.current.setThreads((prev) => {
          const result = applyIncoming(prev, messages, latest.current.openThreadId, me.userId);
          effects = result.effects;
          return result.threads;
        });
        messages.forEach((item) => held.add(item.envelopeId));
        // If this fails they stay held, and are acknowledged in a later round.
        await ackSaved().catch(() => undefined);
        effects!.typing.forEach((peerId) => showTyping(peerId, true));
        // Their message has arrived, so they are no longer typing it.
        messages.filter((item) => !item.message?.kind).forEach((item) => showTyping(item.from, false));
        latest.current.onEffects(effects!);
        for (const { peerId, groupId, ids } of effects!.delivered) {
          void client.send(peerId, { ...newEvent(), kind: "receipt", status: "delivered", ids }, { silent: true, groupId }).catch(() => undefined);
        }
        const last = effects!.arrived[effects!.arrived.length - 1];
        if (last && document.hidden) void showNotification(last.title, last.text || "New message");
        return true;
      };
      const listen = async () => {
        while (!stop.signal.aborted) {
          try {
            if (!(await round())) return;
            // With messages held back, waiting would return at once.
            if (held.size) await sleep(RETRY_MS);
            else await client.wait();
            await sleep(REST_MS / 10);
          } catch (error) {
            if (signedOut(error)) return clearSession();
            // Offline or the server restarted: the next round tries again.
            await sleep(RETRY_MS);
          }
        }
      };
      void listen();
      stop.signal.addEventListener("abort", () => {
        client.close();
        messenger.current = null;
        release();
      });
    };

    // Only one tab may move the ratchet forward, or messages become unreadable.
    navigator.locks
      .request(`msgmart-e2ee-${userKey}`, { signal: stop.signal }, () => {
        clearTimeout(waiting);
        setStatus("starting");
        return new Promise<void>((release) => {
          run(release).catch((error) => {
            if (signedOut(error)) clearSession();
            console.warn("Secure messaging could not start:", error);
            setStatus("error");
            release();
          });
        });
      })
      .catch(() => undefined);

    return () => {
      clearTimeout(waiting);
      stop.abort();
    };
  }, [signedIn, userKey, attempt, showTyping]);

  /** Starts again, for a device that was removed and wants to link anew. */
  const relink = useCallback(() => {
    setStatus("starting");
    setAttempt((value) => value + 1);
  }, []);

  /** Gives up on the other devices and uses only this one. */
  const useOnlyThis = useCallback(async () => {
    const deviceId = readStored<string>(storeKey(userKey, "device"), "");
    await messagesApi(`devices/${deviceId}`, { action: "only" });
  }, [userKey]);

  const client = () => {
    if (!messenger.current) throw new Error("Messaging is not ready yet.");
    return messenger.current;
  };

  const approveDevice = async (device: LinkedDevice) => {
    const signature = await client().approval(device.deviceId, device.deviceKeys.keys?.[`curve25519:${device.deviceId}`] ?? "");
    await messagesApi(`devices/${device.deviceId}`, { action: "approve", by: client().deviceId, signature });
  };

  /** Links the device whose QR code was scanned, if it is one of mine waiting with that very key. */
  const approveScanned = async (text: string) => {
    if (isInviteQr(text)) throw new Error("That code is from a linked device. Scan it with the new device instead.");
    const scanned = parseLinkQr(text);
    if (!scanned) throw new Error("This is not a MsgMart link code.");
    const device = (await messagesApi<Me>("me")).devices.find((item) => item.deviceId === scanned.deviceId);
    if (!device || device.deviceKeys.keys?.[`curve25519:${device.deviceId}`] !== scanned.identityKey) {
      throw new Error("No device signed in with your number is showing this code. Sign in there with your number first.");
    }
    if (device.approved) return device;
    await approveDevice(device);
    return device;
  };

  /** While showing my one-time code: links a waiting device that proved it scanned it. */
  const approveByInvite = async (invite: string) => {
    for (const device of (await messagesApi<Me>("me")).devices) {
      if (device.approved || !device.linkProof) continue;
      if (device.linkProof !== (await linkProof(invite, device.deviceId, identityOf(device)))) continue;
      await approveDevice(device);
      return device;
    }
    return null;
  };

  /** On a waiting device: answers a linked device's one-time code. */
  const answerInvite = async (text: string) => {
    if (parseLinkQr(text)) throw new Error("That code is from a device waiting to be linked. Scan it with a linked device instead.");
    if (!isInviteQr(text)) throw new Error("This is not a MsgMart link code.");
    const me = waitingAs.current;
    if (!me) throw new Error("This device is not waiting to be linked.");
    await messagesApi(`devices/${me.deviceId}`, { action: "proof", proof: await linkProof(text, me.deviceId, me.identityKey) });
  };

  return {
    status: signedIn ? status : ("signed-out" as const),
    userKey,
    myId,
    typing,
    storageFull,
    code,
    qr,
    relink,
    useOnlyThis,
    deviceId: () => messenger.current?.deviceId,
    /** My own devices, linked or waiting. */
    devices: async () => (await messagesApi<Me>("me")).devices,
    approveDevice,
    approveScanned,
    approveByInvite,
    answerInvite,
    removeDevice: (deviceId: string) => messagesApi(`devices/${deviceId}`, { action: "remove" }),
    send: async (peerId: number, event: Omit<SecureText, "id" | "sentAt"> & { id?: string }, options?: SendOptions) =>
      client().send(peerId, { ...newEvent(), ...event }, options),
    sendTyping: (peerId: number) => {
      if (!messenger.current || Date.now() - (typingSentAt.current.get(peerId) ?? 0) < TYPING_EVERY_MS) return;
      typingSentAt.current.set(peerId, Date.now());
      void messenger.current.send(peerId, { ...newEvent(), kind: "typing" }, { silent: true }).catch(() => undefined);
    },
    securityCode: (peerId: number) => client().securityCode(peerId),
    lookup: (phone: string) => messagesApi<{ userId: number; phone: string }>("lookup", { phone }),
    presence: (peerId: number) => messagesApi<{ online: boolean; lastSeen: string | null }>(`presence/${peerId}`),
    decide: (peerId: number, action: "accept" | "block" | "unblock") => messagesApi(`contacts/${peerId}`, { action }),
    blocked: () => messagesApi<{ people: Array<{ userId: number; phone: string }> }>("blocked"),
  };
}

export type SecureChat = ReturnType<typeof useSecureChat>;
