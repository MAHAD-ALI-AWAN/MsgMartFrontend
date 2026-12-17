// Uploading, downloading and keeping the files of encrypted chats.
import { getCountry } from "@/lib/country";
import { backendPath } from "@/lib/api-client";
import { getAccessToken } from "@/lib/session";
import { decryptFile, encryptFile, safeType } from "./crypto-files";
import type { MediaInfo } from "./engine";
import { apiFetch } from "@/lib/api-client";

export const MAX_FILE = 64 * 1024 * 1024;

const authorized = () => ({ Authorization: `Bearer ${getAccessToken()}` });

async function fail(response: Response): Promise<never> {
  const data = (await response.json().catch(() => ({}))) as { message?: string };
  throw new Error(data.message ?? "The file could not be transferred.");
}

// Decrypted files are kept in IndexedDB; browser localStorage is far too small.
function store(userKey: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(`msgmart-media-${userKey}`, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result.transaction("files", mode).objectStore("files"));
    request.onerror = () => reject(request.error);
  });
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function keep(userKey: string, mediaId: string, blob: Blob) {
  const files = await store(userKey, "readwrite");
  await done(files.put(blob, mediaId));
}

/** For other things kept beside chat files, such as warranty receipts. */
export const keepFile = keep;
export const readFile = async (userKey: string, name: string) => done<Blob | undefined>((await store(userKey, "readonly")).get(name));
export const deleteFile = async (userKey: string, name: string) => done((await store(userKey, "readwrite")).delete(name));

/** Large photos are made smaller before sending, as messengers do. */
async function shrink(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1024 * 1024) return file;
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const smaller = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return smaller ?? file;
}

/** Who may fetch an upload: one person, a group, or contacts (for a status). */
export type MediaTarget = `media/${number}` | `media-group/${string}` | "media-status";

/** Sends the ciphertext and reports how much has left the device (fetch cannot show that). */
function post(path: string, body: ArrayBuffer | Uint8Array, progress?: { onProgress?: (fraction: number) => void; signal?: AbortSignal }): Promise<{ mediaId: string }> {
  // The phone app has no Next.js server, so it calls the backend directly, as the patched fetch does.
  const url = process.env.NEXT_PUBLIC_DIRECT_API === "1" ? (backendPath(path, "POST") ?? path) : path;
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.setRequestHeader("Authorization", authorized().Authorization);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    if (process.env.NEXT_PUBLIC_DIRECT_API === "1") request.setRequestHeader("X-Country", getCountry().code);
    request.upload.onprogress = (event) => event.lengthComputable && progress?.onProgress?.(event.loaded / event.total);
    request.onload = () => {
      let data: { mediaId?: string; message?: string } = {};
      try {
        data = JSON.parse(request.responseText);
      } catch {
        // An empty or broken answer is handled below.
      }
      if (request.status >= 200 && request.status < 300 && data.mediaId) resolve({ mediaId: data.mediaId });
      else reject(new Error(data.message ?? "The file could not be transferred."));
    };
    request.onerror = () => reject(new Error("The file could not be transferred."));
    request.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    progress?.signal?.addEventListener("abort", () => request.abort());
    request.send(body as XMLHttpRequestBodyInit);
  });
}

/** Encrypts on this device, then uploads the ciphertext. */
export async function uploadMedia(
  userKey: string,
  target: MediaTarget,
  file: File,
  progress?: { onProgress?: (fraction: number) => void; signal?: AbortSignal },
): Promise<MediaInfo> {
  const blob = await shrink(file);
  if (blob.size > MAX_FILE) throw new Error("Files can be up to 64 MB.");
  const { bytes, key, iv, hash } = await encryptFile(blob);
  const { mediaId } = await post(`/api/messages/${target}`, bytes, progress);
  const info = { mediaId, key, iv, hash, name: file.name.slice(0, 120), mime: blob.type || file.type, size: blob.size };
  await keep(userKey, mediaId, new Blob([blob], { type: safeType(info.mime) })).catch(() => undefined);
  return info;
}

/** The file from this device, or downloaded and decrypted the first time. */
export async function loadMedia(userKey: string, info: MediaInfo): Promise<Blob> {
  const saved = await store(userKey, "readonly")
    .then((files) => done<Blob | undefined>(files.get(info.mediaId)))
    .catch(() => undefined);
  if (saved) return saved;
  if (!/^[a-f0-9]{32}$/.test(info.mediaId)) throw new Error("Unknown file.");
  const response = await apiFetch(`/api/messages/media/${info.mediaId}`, { headers: authorized() });
  if (!response.ok) await fail(response);
  const blob = await decryptFile(await response.arrayBuffer(), info);
  await keep(userKey, info.mediaId, blob).catch(() => undefined);
  return blob;
}
