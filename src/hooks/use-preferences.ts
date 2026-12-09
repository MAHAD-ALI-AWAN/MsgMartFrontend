"use client";

// Privacy switches and the theme, kept on the account so a new device has them.
import { useCallback, useEffect, useMemo } from "react";
import { useSyncedList } from "@/hooks/use-synced-list";
import { setTheme } from "@/hooks/use-theme";
import { useUserKey } from "@/hooks/use-user-data";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/e2ee/settings";
import { readStored, writeStored } from "@/lib/local-store";
import { storeKey } from "@/lib/session";
import { THEME_KEY } from "@/lib/theme";

type Preference = ({ id: "privacy" } & Settings) | { id: "theme"; theme: string };

const NONE: Preference[] = [];

export function usePreferences() {
  const userKey = useUserKey();

  // Choices made in this browser before they were kept on the account.
  useEffect(() => {
    const key = storeKey(userKey, "prefs");
    if (userKey === "guest" || readStored(storeKey(userKey, "prefs-synced"), false) || readStored<Preference[]>(key, NONE).length) return;
    const old = readStored<Partial<Settings> | null>(storeKey(userKey, "settings"), null);
    const theme = readStored<string | null>(THEME_KEY, null);
    const found: Preference[] = [];
    if (old && "readReceipts" in old) found.push({ ...DEFAULT_SETTINGS, ...old, id: "privacy" });
    if (theme) found.push({ id: "theme", theme });
    if (found.length) writeStored(key, found);
  }, [userKey]);

  const { items, setItems } = useSyncedList<Preference>("prefs", NONE);
  const privacy = items.find((item) => item.id === "privacy");
  const savedTheme = items.find((item) => item.id === "theme");
  const theme = savedTheme?.id === "theme" ? savedTheme.theme : "";

  // The account's theme is put on this device when it arrives or changes.
  useEffect(() => {
    if (theme) setTheme(theme);
  }, [theme]);

  const settings: Settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...(privacy?.id === "privacy" ? privacy : {}) }), [privacy]);

  const setSettings = useCallback(
    (update: (prev: Settings) => Settings) =>
      setItems((list) => {
        const found = list.find((item) => item.id === "privacy");
        const next = update({ ...DEFAULT_SETTINGS, ...(found?.id === "privacy" ? found : {}) });
        return [...list.filter((item) => item.id !== "privacy"), { ...next, id: "privacy" as const }];
      }),
    [setItems]
  );

  const chooseTheme = useCallback(
    (id: string) => {
      setTheme(id);
      setItems((list) => [...list.filter((item) => item.id !== "theme"), { id: "theme" as const, theme: id }]);
    },
    [setItems]
  );

  return { settings, setSettings, chooseTheme };
}
