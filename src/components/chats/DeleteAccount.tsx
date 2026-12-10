"use client";

// Deleting the account for good: Google Play asks for this inside the app.
// The server says what is in the way (open orders, a shop that owes commission).
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { apiClient } from "@/lib/api";
import { readStored, removeStored } from "@/lib/local-store";
import { stopPush } from "@/lib/push";
import { clearSession, getSession, storeKey, userKeyOf } from "@/lib/session";

/** Removes everything this account kept on this device: chats, settings, files and keys. */
async function wipeDevice(userKey: string) {
  const chatKeys = `msgmart-e2ee-${userKey}-`;
  const device = readStored<string>(storeKey(userKey, "device"), "");
  const names = new Set([`msgmart-media-${userKey}`, `msgmart-backup-${userKey}`]);
  // For a browser that cannot list its databases.
  if (device) for (const part of ["matrix-sdk-crypto", "matrix-sdk-crypto-meta"]) names.add(`${chatKeys}${device}::${part}`);
  for (const { name } of (await indexedDB.databases?.().catch(() => [])) ?? []) {
    if (name?.startsWith(chatKeys)) names.add(name);
  }
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(storeKey(userKey, ""))) removeStored(key);
  }
  await Promise.all(
    [...names].map(
      (name) =>
        new Promise<void>((resolve) => {
          const request = indexedDB.deleteDatabase(name);
          request.onsuccess = request.onerror = () => resolve();
          // One still open is deleted as soon as the page reloads.
          setTimeout(resolve, 2000);
        })
    )
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [blockers, setBlockers] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = () => getSession()?.accessToken ?? "";

  async function begin() {
    setError("");
    setTyped("");
    try {
      setBlockers((await apiClient.get<{ blockers: string[] }>("/account/delete-check", token())).blockers);
      setOpen(true);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const userKey = userKeyOf(getSession());
      await apiClient.delete("/account", { confirm: "DELETE" }, token());
      void stopPush().catch(() => undefined);
      // Signed out first, so nothing writes the data back while it is being removed.
      clearSession();
      await wipeDevice(userKey).catch(() => undefined);
      window.location.assign("/login");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <>
        <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-rose-300 hover:bg-shade-900" onClick={() => void begin()}>
          <Trash2 className="size-4" />
          Delete my account
        </button>
        {error && <p role="alert" className="px-4 pb-2 text-xs text-rose-300">{error}</p>}
      </>
    );
  }
  return (
    <div className="m-3 space-y-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-100">
      <p className="font-semibold">Delete your account?</p>
      <p className="text-xs text-rose-200">
        This removes your chats, contacts, devices, reviews, lists, goals, warranties and sign-in, and cannot be undone. Orders you placed stay on the seller&apos;s record without your name or address. If you have a shop, it is closed and its products come off sale.
      </p>
      {blockers.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-xs">
          {blockers.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : (
        <label className="block text-xs">
          Type <span className="font-mono font-semibold">DELETE</span> to confirm
          <input className="mt-1 h-9 w-full rounded-xl border border-rose-400/40 bg-black/30 px-2 text-sm text-white" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
        </label>
      )}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      <div className="flex gap-2">
        {blockers.length === 0 && (
          <button type="button" disabled={busy || typed !== "DELETE"} onClick={() => void remove()} className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
            {busy ? "Deleting…" : "Delete forever"}
          </button>
        )}
        <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-shade-600 px-3 py-2 text-xs text-shade-200">Cancel</button>
      </div>
    </div>
  );
}
