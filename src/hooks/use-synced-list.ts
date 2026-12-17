"use client";

// Lists that live in the database; the browser keeps a copy for offline use.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useUserKey } from "@/hooks/use-user-data";
import { readStored, useStoredState, writeStored } from "@/lib/local-store";
import { getAccessToken, storeKey, useSession } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

export type SyncState = "local" | "saving" | "saved" | "failed";

interface Remote {
  /** /api/<path> */
  path: string;
  /** The field the list travels in. */
  field: string;
}

// Goals and warranties have their own routes; the rest share one.
const OWN_ROUTES = ["goals", "warranties"];
const remoteOf = (name: string): Remote =>
  OWN_ROUTES.includes(name) ? { path: name, field: name } : { path: `lists/${name}`, field: "items" };

/** A wishlist holds plain ids; every other list holds things with an id. */
const idOf = (item: unknown) => (typeof item === "string" ? item : (item as { id: string }).id);

/** The server would not take the list; its message says why. */
class Refused extends Error {}

async function sync(name: string, userKey: string) {
  const { path, field } = remoteOf(name);
  const key = storeKey(userKey, name);
  const dirtyKey = storeKey(userKey, `${name}-unsaved`);
  const syncedKey = storeKey(userKey, `${name}-synced`);
  const local = () => readStored<unknown[] | null>(key, null);
  const call = async (method: "GET" | "PUT", list?: unknown[]) => {
    const response = await apiFetch(`/api/${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
      body: list && JSON.stringify({ [field]: list }),
    });
    if (!response.ok) {
      const { message } = (await response.json().catch(() => ({}))) as { message?: unknown };
      if (response.status === 400 || response.status === 413) throw new Refused([message].flat().filter(Boolean).join(". "));
      throw new Error(`Saving ${name} failed: ${response.status}`);
    }
    return ((await response.json()) as Record<string, unknown[] | null>)[field];
  };
  const push = async () => {
    const sent = local();
    await call("PUT", sent ?? []);
    // A change made while this was being sent still has to go.
    if (local() === sent) writeStored(dirtyKey, false);
  };

  // Changes not yet saved are sent; otherwise the database is the truth. Before
  // this browser's first sync nothing is sent until the account's list is read,
  // or it would be overwritten.
  const dirty = () => readStored(dirtyKey, false);
  const synced = () => readStored(syncedKey, false);
  if (dirty() && synced()) await push();
  else {
    const remote = await call("GET");
    const mine = local() ?? [];
    if (!synced() && (mine.length || dirty())) {
      // What was made before this browser first synced is added to the account.
      const known = new Set(mine.map(idOf));
      writeStored(key, [...mine, ...(remote ?? []).filter((item) => !known.has(idOf(item)))]);
      writeStored(dirtyKey, true);
      // Merged once: something deleted after this must not come back.
      writeStored(syncedKey, true);
      await push();
    } else if (dirty()) await push();
    else if (JSON.stringify(mine) !== JSON.stringify(remote ?? [])) writeStored(key, remote ?? []);
  }
  writeStored(syncedKey, true);
}

// One of these per list, however many components show it.
interface Channel {
  state: SyncState;
  /** Why the server refused the last save, if it did. */
  error: string;
  watchers: Set<() => void>;
  queued: boolean;
  chain: Promise<unknown>;
  refresh: () => void;
}
const channels = new Map<string, Channel>();

function channelOf(name: string, userKey: string): Channel {
  const id = `${userKey}:${name}`;
  let channel = channels.get(id);
  if (!channel) {
    const set = (state: SyncState, error = "") => {
      channel!.state = state;
      channel!.error = error;
      channel!.watchers.forEach((watcher) => watcher());
    };
    channel = {
      state: "saved",
      error: "",
      watchers: new Set(),
      queued: false,
      chain: Promise.resolve(),
      // Calls made while one is waiting share it; one runs at a time.
      refresh() {
        if (this.queued) return;
        this.queued = true;
        this.chain = this.chain.then(() => {
          this.queued = false;
          return sync(name, userKey).then(
            () => set("saved"),
            (problem) => set("failed", problem instanceof Refused ? problem.message : "")
          );
        });
      },
    };
    channels.set(id, channel);
  }
  return channel;
}

export function useSyncedList<T>(name: string, empty: T[]) {
  const userKey = useUserKey();
  const signedIn = Boolean(useSession()?.accessToken);
  const [items, setStored] = useStoredState<T[]>(storeKey(userKey, name), empty);
  const channel = channelOf(name, userKey);

  const subscribe = useCallback(
    (watcher: () => void) => {
      channel.watchers.add(watcher);
      return () => void channel.watchers.delete(watcher);
    },
    [channel]
  );
  const state = useSyncExternalStore(subscribe, () => channel.state, () => "saved" as const);
  const error = useSyncExternalStore(subscribe, () => channel.error, () => "");

  useEffect(() => {
    if (!signedIn) return;
    // The first to show a list loads it; so does coming back to the window,
    // which picks up what another device changed.
    const refresh = () => channel.refresh();
    if (channel.watchers.size <= 1) refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [signedIn, channel]);

  const setItems = useCallback(
    (update: (items: T[]) => T[]) => {
      let changed = false;
      setStored((prev) => {
        const next = update(prev);
        changed = JSON.stringify(next) !== JSON.stringify(prev);
        return changed ? next : prev;
      });
      if (!signedIn || !changed) return;
      writeStored(storeKey(userKey, `${name}-unsaved`), true);
      channel.refresh();
    },
    [setStored, signedIn, userKey, name, channel]
  );

  const retry = useCallback(() => channel.refresh(), [channel]);

  return { items, setItems, state: signedIn ? state : ("local" as const), error: signedIn ? error : "", retry };
}
