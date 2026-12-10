import { useCallback, useSyncExternalStore } from "react";

/**
 * Tiny localStorage-backed store. Values are cached by their raw string so
 * `useSyncExternalStore` gets a stable snapshot until storage really changes.
 */
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();
/** Values that did not fit in storage. They live here until a later write succeeds. */
const unsaved = new Map<string, unknown>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith("msgmart:")) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function readStored<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  if (unsaved.has(key)) return unsaved.get(key) as T;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return fallback;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

/** False when the value could not be saved and is only held in memory. */
export function writeStored<T>(key: string, value: T): boolean {
  try {
    const raw = JSON.stringify(value);
    window.localStorage.setItem(key, raw);
    cache.set(key, { raw, value });
    unsaved.delete(key);
  } catch {
    // Storage full or unavailable: keep the in-memory value for this session.
    unsaved.set(key, value);
  }
  emit();
  return !unsaved.has(key);
}

export const isSaved = (key: string) => !unsaved.has(key);

export function removeStored(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
  cache.delete(key);
  unsaved.delete(key);
  emit();
}

export function useStoredState<T>(key: string, fallback: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => readStored(key, fallback),
    () => fallback
  );
  const set = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const prev = readStored(key, fallback);
      const next =
        typeof updater === "function"
          ? (updater as (prev: T) => T)(prev)
          : updater;
      writeStored(key, next);
    },
    [key, fallback]
  );
  return [value, set] as const;
}

/** True after hydration; false during server render and the first client render. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}
