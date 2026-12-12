"use client";

// Messaging runs for the whole app, so messages and calls arrive on every page.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { CallScreen } from "@/components/chats/CallScreen";
import { GroupCallScreen } from "@/components/chats/GroupCallScreen";
import { LockScreen } from "@/components/messaging/LockScreen";
import { RestorePrompt } from "@/components/messaging/RestorePrompt";
import type { ChatThreadItem } from "@/data/chats";
import { useCall } from "@/hooks/use-call";
import { useGroupCall } from "@/hooks/use-group-call";
import { useSecureChat, type LinkedDevice } from "@/hooks/use-secure-chat";
import { useThreadsStore } from "@/hooks/use-user-data";
import { messagesApi } from "@/lib/e2ee/api";
import type { Lock } from "@/lib/e2ee/app-lock";
import { setFingerprintSetting } from "@/lib/biometric";
import { dropExpired, groupThreadId, MAX_KEPT, peerThreadId } from "@/lib/e2ee/apply";
import { backUpIfDue } from "@/lib/e2ee/auto-backup";
import type { CallSignal, SecureText } from "@/lib/e2ee/engine";
import { applyGroups, applyProfiles, type GroupInfo, type Profile } from "@/lib/e2ee/groups";
import { uploadMedia } from "@/lib/e2ee/media";
import { NO_CALLS, type CallRecord } from "@/lib/e2ee/settings";
import { applyStatuses, liveStatuses, NO_STATUSES, type Status } from "@/lib/e2ee/statuses";
import { readStored, useStoredState, writeStored } from "@/lib/local-store";
import { useSyncedList } from "@/hooks/use-synced-list";
import { usePreferences } from "@/hooks/use-preferences";
import { notifyPermission, showNotification } from "@/lib/notify";
import { findDrops } from "@/lib/price-drop";
import { daysLeft, NO_WARRANTIES, REMIND_DAYS, type Warranty } from "@/lib/warranty";
import { signOut } from "@/lib/push";
import { storeKey } from "@/lib/session";
import { nowTime } from "@/lib/time";

const GROUPS_MS = 30 * 1000;
const PROFILES_MS = 60 * 1000;
const BACKUP_MS = 10 * 60 * 1000;
const DEVICES_MS = 15 * 1000;
const EXPIRY_MS = 5 * 1000;
const NO_DEVICES: LinkedDevice[] = [];

export type GroupAction = "add" | "remove" | "leave" | "rename" | "photo" | "delete";

type Event = Omit<SecureText, "id" | "sentAt"> & { id?: string };

function useMessagingValue() {
  const { userKey, threads, setThreads } = useThreadsStore();
  const [statuses, setStatuses] = useStoredState<Status[]>(storeKey(userKey, "statuses"), NO_STATUSES);
  const [callLog, setCallLog] = useStoredState<CallRecord[]>(storeKey(userKey, "calls"), NO_CALLS);
  const { settings, setSettings, chooseTheme } = usePreferences();
  const [openThreadId, setOpenThread] = useState("");
  const [lock, setLock] = useStoredState<Lock | null>(storeKey(userKey, "lock"), null);
  const [unlocked, setUnlocked] = useState("");
  // Loaded here too, so reminders work on a device that never opened the locker.
  const { items: warranties } = useSyncedList<Warranty>("warranties", NO_WARRANTIES);

  /** For a forgotten PIN: nothing private stays behind. */
  function wipeAndSignOut() {
    setThreads(() => []);
    setStatuses([]);
    setCallLog([]);
    // Only this device is wiped: the empty list must not be sent to the account.
    writeStored(storeKey(userKey, "warranties-unsaved"), false);
    writeStored(storeKey(userKey, "warranties"), NO_WARRANTIES);
    writeStored(storeKey(userKey, "store-chat"), []);
    writeStored(storeKey(userKey, "store-delivery"), null);
    indexedDB.deleteDatabase(`msgmart-media-${userKey}`);
    indexedDB.deleteDatabase(`msgmart-backup-${userKey}`);
    setLock(null);
    signOut();
  }
  const latestThreads = useRef<ChatThreadItem[]>(threads);

  const syncGroups = async () => {
    const { groups } = await messagesApi<{ groups: GroupInfo[] }>("groups");
    setThreads((prev) => applyGroups(prev, groups));
  };

  /** A line in the chat and an entry in the call list. */
  const record = (threadId: string, text: string, info: Omit<CallRecord, "id" | "threadId" | "at">) => {
    const id = crypto.randomUUID();
    setCallLog((prev) => [{ id, threadId, at: Date.now(), ...info }, ...prev].slice(0, 100));
    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === threadId
          ? {
              ...thread,
              lastMessage: `📞 ${text}`,
              lastMessageFromBuyer: false,
              updatedAt: nowTime(),
              lastAt: Date.now(),
              messages: [...thread.messages, { id: `msg-${id}`, sender: "other" as const, text: `📞 ${text}`, timestamp: nowTime(), seen: true }].slice(-MAX_KEPT),
            }
          : thread
      )
    );
  };

  // The call and messaging hooks need each other, so they go through a ref.
  const secureRef = useRef<ReturnType<typeof useSecureChat> | null>(null);

  /** Repeats on my other devices what this one did. */
  const mirror = (chat: SecureText["mirror"], event: Event) => {
    const secure = secureRef.current;
    if (secure?.myId) void secure.send(secure.myId, { ...event, mirror: chat }, { silent: true }).catch(() => undefined);
  };
  const taken = (call: CallSignal) => mirror(undefined, { kind: "call", call });

  const calls = useCall({
    send: async (to, call, silent, callEnd) => secureRef.current?.send(to, { kind: "call", call }, { silent, ring: !silent, callEnd }),
    log: (to, text, info) => record(peerThreadId(to), text, info),
    taken,
  });
  const [myIdForCalls, setMyIdForCalls] = useState(0);
  const groupCalls = useGroupCall({
    myId: myIdForCalls,
    send: async (to, groupId, call, ring) => secureRef.current?.send(to, { kind: "call", call }, { silent: true, groupId, ring }),
    taken,
    log: (groupId, video, outgoing, note) =>
      record(groupThreadId(groupId), `${video ? "Group video call" : "Group voice call"} · ${note}`, { video, outgoing, missed: note === "missed" }),
  });

  const secure = useSecureChat(setThreads, openThreadId, (effects) => {
    for (const item of effects.calls) {
      if (item.mine) {
        if (item.signal.action === "taken") {
          calls.takenElsewhere(item.signal.callId);
          groupCalls.takenElsewhere(item.signal.callId);
        }
        continue;
      }
      if (item.groupId) {
        const thread = latestThreads.current.find((entry) => entry.id === groupThreadId(item.groupId!));
        const group = { groupId: item.groupId, name: thread?.title ?? "Group", members: thread?.members?.map((member) => member.userId) ?? [] };
        groupCalls.receive(group, item.peerId, item.sentAt, item.signal, Boolean(calls.call));
      } else if (item.signal.action === "offer" && groupCalls.call) {
        void secureRef.current?.send(item.peerId, { kind: "call", call: { action: "busy", callId: item.signal.callId } }, { silent: true }).catch(() => undefined);
      } else {
        const name = latestThreads.current.find((thread) => thread.id === peerThreadId(item.peerId))?.title ?? item.phone;
        calls.receive(item.peerId, name, item.sentAt, item.signal);
      }
    }
    if (effects.statuses.length) setStatuses((prev) => applyStatuses(prev, effects.statuses));
    if (effects.unknownGroup) void syncGroups().catch(() => undefined);
  });

  const sync = useRef(syncGroups);
  // The Decline button of the phone's call screen: say no as soon as that call has shown up.
  useEffect(() => {
    if (calls.call?.phase !== "incoming") return;
    const at = Number(sessionStorage.getItem("msgmart:decline-call") ?? 0);
    if (!at) return;
    sessionStorage.removeItem("msgmart:decline-call");
    if (Date.now() - at < 60_000) calls.hangUp();
  }, [calls]);

  // The Answer button of the phone's call screen: pick up as soon as that call has shown up.
  useEffect(() => {
    if (calls.call?.phase !== "incoming") return;
    const at = Number(sessionStorage.getItem("msgmart:answer-call") ?? 0);
    if (!at) return;
    sessionStorage.removeItem("msgmart:answer-call");
    if (Date.now() - at < 60_000) void calls.accept();
  }, [calls]);

  useEffect(() => {
    secureRef.current = secure;
    latestThreads.current = threads;
    sync.current = syncGroups;
  });
  const ready = secure.status === "ready";
  if (secure.myId !== myIdForCalls) setMyIdForCalls(secure.myId);

  useEffect(() => {
    if (!ready) return;
    const run = () => void sync.current().catch(() => undefined);
    run();
    const timer = setInterval(run, GROUPS_MS);
    return () => clearInterval(timer);
  }, [ready]);

  const peerIds = threads.flatMap((thread) => (thread.peerId ? [thread.peerId] : [])).sort().join(",");
  useEffect(() => {
    if (!ready || !peerIds) return;
    const run = () =>
      void messagesApi<{ profiles: Profile[] }>("profiles", { ids: peerIds.split(",").map(Number).slice(0, 100) })
        .then(({ profiles }) => setThreads((prev) => applyProfiles(prev, profiles)))
        .catch(() => undefined);
    run();
    const timer = setInterval(run, PROFILES_MS);
    return () => clearInterval(timer);
  }, [ready, peerIds, setThreads]);

  useEffect(() => {
    if (!ready) return;
    const run = () => void backUpIfDue(userKey, latestThreads.current).catch(() => undefined);
    run();
    const timer = setInterval(run, BACKUP_MS);
    return () => clearInterval(timer);
  }, [ready, userKey]);

  // What a group chose is watched, and the group is told when it gets cheaper.
  async function watchPrices() {
    const key = storeKey(userKey, "watched");
    const checked = readStored<Record<string, number>>(key, {});
    const next = { ...checked };
    const drops = await findDrops(latestThreads.current, next);
    writeStored(key, next);
    const me = secureRef.current;
    if (!me?.myId) return;
    for (const { thread, id, text, mart, products } of drops) {
      if (thread.messages.some((m) => m.id === id)) continue;
      const others = (thread.members ?? []).map((member) => member.userId).filter((userId) => userId !== me.myId);
      const event: Event = { id, text, mart: { ...mart, products }, expiresIn: thread.timer };
      const sent = await Promise.allSettled(others.map((userId) => me.send(userId, event, { groupId: thread.groupId })));
      if (sent.length && sent.every((result) => result.status === "rejected")) continue;
      mirror({ groupId: thread.groupId }, event);
      const sentAt = Date.now();
      const expiresAt = thread.timer ? sentAt + thread.timer * 1000 : undefined;
      setThreads((prev) =>
        prev.map((item) =>
          item.id === thread.id && !item.messages.some((m) => m.id === id)
            ? { ...item, lastMessage: text, lastAt: sentAt, updatedAt: nowTime(), messages: [...item.messages, { id, sender: "buyer" as const, status: "sent" as const, text, mart, products, sentAt, expiresAt, timestamp: nowTime() }].slice(-MAX_KEPT) }
            : item
        )
      );
    }
  }
  const watch = useRef(watchPrices);
  useEffect(() => {
    watch.current = watchPrices;
  });
  useEffect(() => {
    if (!ready) return;
    const run = () => void watch.current().catch(() => undefined);
    run();
    const timer = setInterval(run, BACKUP_MS);
    return () => clearInterval(timer);
  }, [ready]);

  // One reminder for each warranty that is about to end.
  useEffect(() => {
    const key = storeKey(userKey, "reminded");
    const done = readStored<string[]>(key, []);
    const ending = warranties.filter((item) => !done.includes(item.id) && daysLeft(item) >= 0 && daysLeft(item) <= REMIND_DAYS);
    if (!ending.length || notifyPermission() !== "granted") return;
    for (const item of ending) void showNotification("Warranty ending soon", `${item.name}: ${daysLeft(item)} days left`, "/warranty");
    writeStored(key, [...done, ...ending.map((item) => item.id)]);
  }, [userKey, warranties]);

  // Linked devices, so a new one asking to join is noticed.
  const [devices, setDevices] = useState<LinkedDevice[]>(NO_DEVICES);
  const refreshDevices = async () => {
    const list = await secureRef.current?.devices();
    if (list) setDevices(list);
  };
  const refresh = useRef(refreshDevices);
  useEffect(() => {
    refresh.current = refreshDevices;
  });
  useEffect(() => {
    if (!ready) return;
    const run = () => void refresh.current().catch(() => undefined);
    run();
    const timer = setInterval(run, DEVICES_MS);
    return () => clearInterval(timer);
  }, [ready]);

  // Disappearing messages and day-old statuses are removed while the app is open.
  useEffect(() => {
    const timer = setInterval(() => {
      if (dropExpired(latestThreads.current) !== latestThreads.current) setThreads((prev) => dropExpired(prev));
    }, EXPIRY_MS);
    return () => clearInterval(timer);
  }, [setThreads]);

  /** People who can be added to a group, or who see my status. */
  const contacts = threads.filter((thread) => thread.peerId && !thread.request);

  async function createGroup(name: string, memberIds: number[], avatar = "") {
    const group = await messagesApi<GroupInfo>("groups", { name, memberIds, ...(avatar ? { avatar } : {}) });
    await syncGroups();
    return groupThreadId(group.groupId);
  }

  async function changeGroup(groupId: string, action: GroupAction, extra: { userId?: number; name?: string; avatar?: string } = {}) {
    await messagesApi(`groups/${groupId}`, { action, ...extra });
    await syncGroups();
  }

  const toContacts = (event: Event) =>
    Promise.allSettled(contacts.map((thread) => secure.send(thread.peerId!, event, { silent: true })));

  /** One encrypted copy of the file; its key goes to each contact separately. */
  async function postStatus(text: string, file?: File) {
    const media = file ? await uploadMedia(userKey, "media-status", file) : undefined;
    const event: Event = { id: crypto.randomUUID(), kind: "status", text, media };
    const results = await toContacts(event);
    if (results.length && results.every((result) => result.status === "rejected")) throw new Error("The status could not be sent.");
    mirror(undefined, event);
    setStatuses((prev) => [...liveStatuses(prev), { id: event.id!, authorId: 0, author: "My status", text, media, createdAt: Date.now() }]);
  }

  function deleteStatus(id: string) {
    setStatuses((prev) => prev.filter((status) => !(status.authorId === 0 && status.id === id)));
    const event: Event = { kind: "status-delete", targetId: id };
    void toContacts(event);
    mirror(undefined, event);
  }

  function viewStatus(status: Status) {
    if (status.seen || status.authorId === 0) return;
    setStatuses((prev) => prev.map((item) => (item.authorId === status.authorId && item.id === status.id ? { ...item, seen: true } : item)));
    // Like blue ticks: nothing is told when read receipts are off.
    if (settings.readReceipts) {
      void secure.send(status.authorId, { kind: "status-view", targetId: status.id }, { silent: true }).catch(() => undefined);
    }
  }

  return {
    userKey,
    lock,
    unlocked,
    setUnlocked,
    setLock: (next: Lock | null) => {
      // Setting a PIN does not lock the person out straight away.
      setUnlocked(next?.hash ?? "");
      // Without the app lock there is nothing for a fingerprint to open.
      if (!next) void setFingerprintSetting(false);
      setLock(next);
    },
    wipeAndSignOut,
    secure,
    calls,
    groupCalls,
    setOpenThread,
    threads,
    setThreads,
    contacts,
    statuses,
    callLog,
    clearCallLog: () => setCallLog([]),
    settings,
    setSettings,
    chooseTheme,
    devices,
    refreshDevices,
    mirror,
    createGroup,
    changeGroup,
    postStatus,
    deleteStatus,
    viewStatus,
  };
}

export type Messaging = ReturnType<typeof useMessagingValue>;

const MessagingContext = createContext<Messaging | null>(null);

export function MessagingProvider({ children }: { children: React.ReactNode }) {
  const value = useMessagingValue();
  return (
    <MessagingContext.Provider value={value}>
      <LockScreen lock={value.lock} unlocked={value.unlocked} setUnlocked={value.setUnlocked} onForgot={value.wipeAndSignOut}>
        {children}
        {/* A dialog sits outside the lock screen, so it waits for the PIN. */}
        {(!value.lock || value.unlocked === value.lock.hash) && <RestorePrompt userKey={value.userKey} setThreads={value.setThreads} />}
      </LockScreen>
      {/* Calls can still be answered while locked. */}
      <CallScreen
        calls={value.calls}
        person={(() => {
          const thread = value.threads.find((entry) => entry.id === peerThreadId(value.calls.call?.peerId ?? 0));
          return thread && { initials: thread.avatarInitials, image: thread.avatar };
        })()}
      />
      <GroupCallScreen
        calls={value.groupCalls}
        nameOf={(userId) => {
          const group = value.threads.find((thread) => thread.groupId === value.groupCalls.call?.groupId);
          const member = group?.members?.find((item) => item.userId === userId);
          return member?.name || member?.phone || "Member";
        }}
      />
    </MessagingContext.Provider>
  );
}

export function useMessaging(): Messaging {
  const value = useContext(MessagingContext);
  if (!value) throw new Error("useMessaging must be used inside MessagingProvider");
  return value;
}
