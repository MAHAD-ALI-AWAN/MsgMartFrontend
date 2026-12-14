import { backendPath } from "@/lib/direct-api";
import { getAccessToken } from "@/lib/session";

const MAX_MB = 60;

/**
 * Sends a recorded video as it is, with its one-time code, and reports how much has gone.
 * Unlike fetch, a request of this kind can say how far it is.
 */
export function uploadVideo<T>(path: string, video: Blob, type: string, tag: string, onProgress: (sent: number, total: number) => void) {
  // The phone app has no Next.js server, so it calls the backend itself.
  const url = process.env.NEXT_PUBLIC_DIRECT_API === "1" ? (backendPath(path, "POST") ?? path) : path;
  return new Promise<T>((resolve, reject) => {
    if (video.size > MAX_MB * 1024 * 1024) return reject(new Error(`The video is over ${MAX_MB} MB. Record a shorter one.`));
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.setRequestHeader("Authorization", `Bearer ${getAccessToken()}`);
    request.setRequestHeader("Content-Type", type);
    request.setRequestHeader("X-Video-Tag", tag);
    request.upload.onprogress = (event) => onProgress(event.loaded, event.lengthComputable ? event.total : video.size);
    request.onload = () => {
      let data: { message?: string | string[] } = {};
      try {
        data = JSON.parse(request.responseText);
      } catch {
        // An answer that is not JSON is treated like any failure below.
      }
      if (request.status >= 200 && request.status < 300) return resolve(data as T);
      const reason = [data.message].flat().filter(Boolean).join(". ");
      reject(new Error(request.status === 401 ? "Please sign in again." : request.status === 413 ? `The video is over ${MAX_MB} MB. Record a shorter one.` : reason || "The video could not be uploaded."));
    };
    request.onerror = () => reject(new Error("The video did not reach us. Check your internet and try again."));
    request.ontimeout = () => reject(new Error("The upload took too long. Check your internet and try again."));
    request.onabort = () => reject(new Error("The upload was stopped."));
    request.send(video);
  });
}
