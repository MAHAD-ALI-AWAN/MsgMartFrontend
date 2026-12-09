"use client";

// The chosen theme, read and changed from the browser.
import { useSyncExternalStore } from "react";
import { applyTheme, DEFAULT_THEME, THEME_KEY, THEME_STEPS, THEMES } from "@/lib/theme";

const listeners = new Set<() => void>();

function readTheme(): string {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw ? (JSON.parse(raw) as string) : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function setTheme(id: string) {
  localStorage.setItem(THEME_KEY, JSON.stringify(id));
  applyTheme(THEMES, id, THEME_STEPS);
  listeners.forEach((listener) => listener());
}

/** The chosen theme's id; the same on every device of this browser, whoever is signed in. */
export function useTheme(): string {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readTheme,
    () => DEFAULT_THEME
  );
}
