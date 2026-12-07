import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;
let current = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const subscribers = new Set<() => void>();

function subscribe(callback: () => void) {
  subscribers.add(callback);
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      subscribers.forEach((subscriber) => subscriber());
    }, TICK_MS);
  }
  return () => {
    subscribers.delete(callback);
    if (subscribers.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
      current = 0;
    }
  };
}

function getSnapshot() {
  if (current === 0) current = Date.now();
  return current;
}

/** Current time in ms, refreshed every 30s. Returns 0 on the server. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
