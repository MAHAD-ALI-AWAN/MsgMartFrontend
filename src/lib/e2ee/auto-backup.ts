// Chat backup, on a schedule or with one tap. Only ciphertext is uploaded.
import type { ChatThreadItem } from "@/data/chats";
import { readStored, writeStored } from "@/lib/local-store";
import { getAccessToken, storeKey } from "@/lib/session";
import { backupKey, openWithKey, saltOf, sealWithKey, type BackupKey } from "./crypto-files";
import { applyExtras, collectExtras, type Extras } from "./backup-extras";
import { applyErasures, isKept, type Erasure } from "./merge";
import { apiFetch } from "@/lib/api-client";

export interface Backup {
  /** 1 held only the chats; 2 also holds what is saved on the phone and a record of the account. */
  version: 1 | 2;
  threads: ChatThreadItem[];
  extras?: Extras;
  /** What came back besides the chats, said in words. Filled in when a backup is opened. */
  restored?: string[];
}

const HOUR_MS = 60 * 60 * 1000;
export const EVERY_MS = { hourly: HOUR_MS, daily: 24 * HOUR_MS, weekly: 7 * 24 * HOUR_MS, off: Infinity };
export type Every = keyof typeof EVERY_MS;

export async function backupCall(path: string, method: string, body?: BodyInit) {
  const response = await apiFetch(`/api/messages/${path}`, {
    method,
    headers: { Authorization: `Bearer ${getAccessToken()}`, ...(body ? { "Content-Type": "application/octet-stream" } : {}) },
    body,
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "The backup service is unavailable.");
  }
  return response;
}

export const backupSavedAt = async () => ((await (await backupCall("backup-info", "GET")).json()) as { savedAt: string | null }).savedAt;
const download = async () => (await backupCall("backup", "GET")).arrayBuffer();

// The key is stored so that it can be used but can never be read back out.
export interface AutoBackup extends BackupKey {
  lastAt: number;
  every: Every;
}

async function store<T>(userKey: string, mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(`msgmart-backup-${userKey}`, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("auto");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const request = act(open.result.transaction("auto", mode).objectStore("auto"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      // Closes once the work is done, so that signing out can delete the database.
      open.result.close();
    };
  });
}

export async function readAutoBackup(userKey: string): Promise<AutoBackup | undefined> {
  const saved = await store<AutoBackup | undefined>(userKey, "readonly", (db) => db.get("key"));
  return saved && { ...saved, every: saved.every ?? "daily" };
}

const write = (userKey: string, value: AutoBackup) => store(userKey, "readwrite", (db) => db.put(value, "key"));

export const forgetBackupKey = (userKey: string) => store(userKey, "readwrite", (db) => db.delete("key"));

export async function setBackupEvery(userKey: string, every: Every) {
  const saved = await readAutoBackup(userKey);
  if (saved) await write(userKey, { ...saved, every });
}

async function upload(userKey: string, threads: ChatThreadItem[], key: BackupKey) {
  const kept = threads.filter(isKept);
  await backupCall("backup", "PUT", await sealWithKey({ version: 2, threads: kept, extras: await collectExtras(userKey) } satisfies Backup, key));
  return kept.length;
}

/** Opens a backup, puts back what the phone lacks beyond the chats, and says what that was. */
async function opened(userKey: string, data: Backup): Promise<Backup> {
  return { ...data, restored: await applyExtras(userKey, data.extras).catch(() => []) };
}

// Removals the backup has not heard of yet: no connection, or no password here.
const NONE: Erasure[] = [];
const eraseKey = (userKey: string) => storeKey(userKey, "backup-erase");
const pending = (userKey: string) => readStored<Erasure[]>(eraseKey(userKey), NONE);
const done = (userKey: string, count: number) => writeStored(eraseKey(userKey), pending(userKey).slice(count));

// One at a time, so two changes to the backup cannot overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

async function eraseNow(userKey: string) {
  const erasures = pending(userKey);
  const saved = await readAutoBackup(userKey);
  if (!erasures.length || !saved) return;
  if (await backupSavedAt()) {
    const data = await openWithKey<Backup>(await checkedDownload(userKey, saved), saved);
    await upload(userKey, applyErasures(data.threads, erasures), saved);
  }
  done(userKey, erasures.length);
}

/** Takes what was just removed here out of the backup in the account too. */
export function eraseFromBackup(userKey: string, erasure: Erasure) {
  writeStored(eraseKey(userKey), [...pending(userKey), erasure]);
  // A failure is tried again by backUpIfDue.
  void inTurn(() => eraseNow(userKey)).catch(() => undefined);
}

/** A new password: replaces the backup and keeps the key for next time. */
export async function setUpBackup(userKey: string, password: string, threads: ChatThreadItem[]) {
  const key = await backupKey(password);
  const count = await upload(userKey, threads, key);
  await write(userKey, { ...key, lastAt: Date.now(), every: "daily" });
  return count;
}

/** Opens the backup of another device with its password, then carries on backing up here. */
export async function adoptBackup(userKey: string, password: string): Promise<Backup> {
  const bytes = await download();
  const key = await backupKey(password, saltOf(bytes));
  const data = await opened(userKey, await openWithKey<Backup>(bytes, key));
  // lastAt 0: the restored and local chats are saved together at the next run.
  await write(userKey, { ...key, lastAt: 0, every: "daily" });
  // Removed here before the password was known: do not bring it back.
  const threads = applyErasures(data.threads, pending(userKey));
  void inTurn(() => eraseNow(userKey)).catch(() => undefined);
  return { ...data, threads };
}

// A different salt means the password was changed on another device.
const sameKey = (bytes: ArrayBuffer, key: BackupKey) => saltOf(bytes).every((byte, index) => byte === key.salt[index]);

async function checkedDownload(userKey: string, key: BackupKey) {
  const bytes = await download();
  if (sameKey(bytes, key)) return bytes;
  await forgetBackupKey(userKey);
  throw new Error("The backup password was changed on another device. Enter the new one.");
}

export function backUpNow(userKey: string, threads: ChatThreadItem[]) {
  return inTurn(async () => {
    const saved = await readAutoBackup(userKey);
    if (!saved) throw new Error("Choose a backup password first.");
    if (await backupSavedAt()) await checkedDownload(userKey, saved);
    // This copy is made from the chats here, which no longer hold what was removed.
    const erased = pending(userKey).length;
    const count = await upload(userKey, threads, saved);
    done(userKey, erased);
    await write(userKey, { ...saved, lastAt: Date.now() });
    return count;
  });
}

export async function restoreWithSavedKey(userKey: string): Promise<Backup> {
  const saved = await readAutoBackup(userKey);
  if (!saved) throw new Error("Enter your backup password.");
  const data = await opened(userKey, await openWithKey<Backup>(await checkedDownload(userKey, saved), saved));
  return { ...data, threads: applyErasures(data.threads, pending(userKey)) };
}

/** Runs while the app is open. */
export async function backUpIfDue(userKey: string, threads: ChatThreadItem[]) {
  await inTurn(() => eraseNow(userKey));
  const saved = await readAutoBackup(userKey);
  if (!saved || Date.now() - saved.lastAt < EVERY_MS[saved.every] || !threads.some(isKept)) return;
  // Deleted on another device: do not bring it back.
  if (!(await backupSavedAt())) return void (await forgetBackupKey(userKey));
  await backUpNow(userKey, threads);
}
