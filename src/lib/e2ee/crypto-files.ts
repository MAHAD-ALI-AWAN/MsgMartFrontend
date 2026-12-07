// Encryption of files and backups with the browser's own AES-GCM.
import type { MediaInfo } from "./engine";

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const sha256 = async (bytes: BufferSource) => toBase64(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));

// Only these are ever shown inside the app. Anything else is a plain download,
// so a received file can never run as a page of this site.
const SHOWN: Record<string, "image" | "video" | "audio"> = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/gif": "image",
  "image/webp": "image",
  "video/mp4": "video",
  "video/webm": "video",
  "audio/webm": "audio",
  "audio/ogg": "audio",
  "audio/mp4": "audio",
  "audio/mpeg": "audio",
};

const baseType = (mime: string) => mime.split(";")[0].trim().toLowerCase();

export const mediaKind = (mime: string) => SHOWN[baseType(mime)] ?? "file";
export const safeType = (mime: string) => (SHOWN[baseType(mime)] ? baseType(mime) : "application/octet-stream");

/** A fresh key for every file; it is sent only inside the encrypted message. */
export async function encryptFile(file: Blob) {
  const key = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  const bytes = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, secret, await file.arrayBuffer()));
  return { bytes, key: toBase64(key), iv: toBase64(iv), hash: await sha256(bytes) };
}

export async function decryptFile(bytes: ArrayBuffer, info: MediaInfo): Promise<Blob> {
  // The server must hand back exactly the file the sender made.
  if ((await sha256(bytes)) !== info.hash) throw new Error("This file was changed on the way.");
  const secret = await crypto.subtle.importKey("raw", fromBase64(info.key), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(info.iv) }, secret, bytes);
  return new Blob([plain], { type: safeType(info.mime) });
}

const MAGIC = new TextEncoder().encode("MMB1");
// Slow on purpose, so passwords are expensive to guess.
const ROUNDS = 600_000;

async function passwordKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export interface BackupKey {
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
}

export async function backupKey(password: string): Promise<BackupKey> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt, key: await passwordKey(password, salt) };
}

/** Layout: "MMB1", 16 bytes of salt, 12 of IV, then the ciphertext. */
export async function sealWithKey(data: unknown, { key, salt }: BackupKey): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const out = new Uint8Array(32 + cipher.length);
  out.set(MAGIC, 0);
  out.set(salt, 4);
  out.set(iv, 20);
  out.set(cipher, 32);
  return out;
}

export const sealBackup = async (data: unknown, password: string) => sealWithKey(data, await backupKey(password));

export async function openBackup<T>(bytes: ArrayBuffer, password: string): Promise<T> {
  const all = new Uint8Array(bytes);
  if (all.length < 32 || !MAGIC.every((byte, index) => all[index] === byte)) throw new Error("This is not a MsgMart backup.");
  const key = await passwordKey(password, all.slice(4, 20));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(20, 32) }, key, all.slice(32)).catch(() => {
    throw new Error("Wrong password.");
  });
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
