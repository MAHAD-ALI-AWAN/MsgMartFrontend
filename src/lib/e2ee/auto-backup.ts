// Chat backup, by hand or once a day. Only ciphertext is uploaded.
import type { ChatThreadItem } from "@/data/chats";
import { getAccessToken } from "@/lib/session";
import { isPeople } from "./apply";
import { backupKey, sealWithKey, type BackupKey } from "./crypto-files";

export interface Backup {
  version: 1;
  threads: ChatThreadItem[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function backupCall(path: string, method: string, body?: BodyInit) {
  const response = await fetch(`/api/messages/${path}`, {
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

// The key is stored so that it can encrypt but can never be read back out.
interface Saved extends BackupKey {
  lastAt: number;
}

function store(userKey: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(`msgmart-backup-${userKey}`, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("auto");
    request.onsuccess = () => resolve(request.result.transaction("auto", mode).objectStore("auto"));
    request.onerror = () => reject(request.error);
  });
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const read = async (userKey: string) => done<Saved | undefined>((await store(userKey, "readonly")).get("key"));
const write = async (userKey: string, value: Saved) => done((await store(userKey, "readwrite")).put(value, "key"));

export const autoBackupOn = async (userKey: string) => Boolean(await read(userKey));

export async function turnOffAutoBackup(userKey: string) {
  await done((await store(userKey, "readwrite")).delete("key"));
}

export async function backUp(threads: ChatThreadItem[], key: BackupKey) {
  const people = threads.filter(isPeople);
  await backupCall("backup", "PUT", await sealWithKey({ version: 1, threads: people } satisfies Backup, key));
  return people.length;
}

export async function turnOnAutoBackup(userKey: string, password: string, threads: ChatThreadItem[]) {
  const key = await backupKey(password);
  const count = await backUp(threads, key);
  await write(userKey, { ...key, lastAt: Date.now() });
  return count;
}

/** Runs while the app is open. */
export async function backUpIfDue(userKey: string, threads: ChatThreadItem[]) {
  const saved = await read(userKey);
  if (!saved || Date.now() - saved.lastAt < DAY_MS || !threads.some(isPeople)) return;
  await backUp(threads, saved);
  await write(userKey, { ...saved, lastAt: Date.now() });
}
