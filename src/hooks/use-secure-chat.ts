import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatThreadItem } from "@/data/chats";
import { messagesApi } from "@/lib/e2ee/api";
import { applyIncoming, type Effects } from "@/lib/e2ee/apply";
import type { SecureMessenger, SecureText } from "@/lib/e2ee/engine";
import { readStored, writeStored } from "@/lib/local-store";
import { showNotification } from "@/lib/notify";
import { storeKey, useSession, userKeyOf } from "@/lib/session";

export type SecureStatus =
  | "signed-out"
  | "starting"
  | "ready"
  /** Another tab of this browser is handling messages. */
  | "other-tab"
  /** Messages currently go to a different phone or browser. */
  | "elsewhere"
  | "error";

// A short rest between rounds that brought nothing, so errors do not spin.
const REST_MS = 1000;
const RETRY_MS = 3000;
const TYPING_MS = 6000;
const TYPING_EVERY_MS = 4000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const newEvent = () => ({ id: crypto.randomUUID(), sentAt: new Date().toISOString() });

/**
 * Runs end-to-end encrypted messaging while the chats page is open: keeps this
 * device's keys, decrypts what arrives and encrypts what is sent.
 */
export function useSecureChat(
  setThreads: (update: (prev: ChatThreadItem[]) => ChatThreadItem[]) => void,
  openThreadId: string,
  onCalls: (calls: Effects["calls"]) => void
) {
  const session = useSession();
  const userKey = userKeyOf(session);
  const signedIn = Boolean(session?.accessToken);
  const [status, setStatus] = useState<SecureStatus>("starting");
  const [attempt, setAttempt] = useState(0);
  const messenger = useRef<SecureMessenger | null>(null);
  const takeOver = useRef(false);
  const latest = useRef({ setThreads, openThreadId, onCalls });
  useEffect(() => {
    latest.current = { setThreads, openThreadId, onCalls };
  });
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

      const me = await messagesApi<{ userId: number; deviceId: string | null; deviceKeys: { keys?: Record<string, string> } | null }>("me");
      const deviceKey = storeKey(userKey, "device");
      let deviceId = readStored<string>(deviceKey, "");
      const open = (id: string) =>
        SecureMessenger.open({ sdk, api: messagesApi, userId: me.userId, deviceId: id, storeName: `msgmart-e2ee-${userKey}-${id}` });
      const freshId = () => crypto.randomUUID().replace(/-/g, "").toUpperCase();

      if (me.deviceId && me.deviceId !== deviceId && !takeOver.current) {
        setStatus("elsewhere");
        release();
        return;
      }
      // Keys are never reused under a new name, nor a name with new keys.
      let client: SecureMessenger | null = me.deviceId && me.deviceId === deviceId ? await open(deviceId) : null;
      if (client && me.deviceKeys?.keys?.[`curve25519:${deviceId}`] !== client.identityKey) {
        client.close();
        client = null;
      }
      if (!client) {
        deviceId = freshId();
        writeStored(deviceKey, deviceId);
        client = await open(deviceId);
      }
      takeOver.current = false;
      await client.register();
      if (stop.signal.aborted) {
        client.close();
        release();
        return;
      }
      messenger.current = client;
      setStatus("ready");

      const round = async () => {
        const { replaced, messages } = await client.receive();
        if (replaced) {
          setStatus("elsewhere");
          return false;
        }
        if (messages.length === 0) return true;
        // Saved before the server is told it may delete them.
        let effects: Effects | undefined;
        latest.current.setThreads((prev) => {
          const result = applyIncoming(prev, messages, latest.current.openThreadId);
          effects = result.effects;
          return result.threads;
        });
        await client.ack(messages.map((item) => item.envelopeId));
        effects!.typing.forEach((peerId) => showTyping(peerId, true));
        // Their message has arrived, so they are no longer typing it.
        messages.filter((item) => !item.message?.kind).forEach((item) => showTyping(item.from, false));
        if (effects!.calls.length) latest.current.onCalls(effects!.calls);
        for (const [peerId, ids] of effects!.delivered) {
          // Someone not accepted yet is told nothing.
          if (messages.some((item) => item.from === peerId && item.accepted)) {
            void client.send(peerId, { ...newEvent(), kind: "receipt", status: "delivered", ids }, true).catch(() => undefined);
          }
        }
        const last = effects!.arrived[effects!.arrived.length - 1];
        if (last && document.hidden) void showNotification(last.phone, last.text || "New message");
        return true;
      };
      const listen = async () => {
        while (!stop.signal.aborted) {
          try {
            if (!(await round())) return;
            await client.wait();
            await sleep(REST_MS / 10);
          } catch {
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

  const moveHere = useCallback(() => {
    takeOver.current = true;
    setStatus("starting");
    setAttempt((value) => value + 1);
  }, []);

  const client = () => {
    if (!messenger.current) throw new Error("Messaging is not ready yet.");
    return messenger.current;
  };

  return {
    status: signedIn ? status : ("signed-out" as const),
    userKey,
    typing,
    moveHere,
    /** Sends one event; `silent` ones raise no notification. */
    send: (peerId: number, event: Omit<SecureText, "id" | "sentAt"> & { id?: string }, silent = false) =>
      client().send(peerId, { ...newEvent(), ...event }, silent),
    sendTyping: (peerId: number) => {
      if (!messenger.current || Date.now() - (typingSentAt.current.get(peerId) ?? 0) < TYPING_EVERY_MS) return;
      typingSentAt.current.set(peerId, Date.now());
      void messenger.current.send(peerId, { ...newEvent(), kind: "typing" }, true).catch(() => undefined);
    },
    securityCode: (peerId: number) => client().securityCode(peerId),
    lookup: (phone: string) => messagesApi<{ userId: number; phone: string }>("lookup", { phone }),
    presence: (peerId: number) => messagesApi<{ online: boolean; lastSeen: string | null }>(`presence/${peerId}`),
    decide: (peerId: number, action: "accept" | "block") => messagesApi(`contacts/${peerId}`, { action }),
  };
}

export type SecureChat = ReturnType<typeof useSecureChat>;
