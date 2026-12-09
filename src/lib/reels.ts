// Shops' short videos: the types, the upload, and making a phone video small enough to send.
import { getAccessToken } from "@/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export const MAX_REEL_BYTES = 25 * 1024 * 1024;
export const MAX_REEL_SECONDS = 60;

export interface Reel {
  id: number;
  /** A path on the server; use reelUrl. */
  video: string;
  caption: string;
  seconds: number;
  views: number;
  likes: number;
  comments: number;
  liked: boolean;
  createdAt: string;
  shop: { id: number; name: string; emoji: string };
  product: { id: number; name: string; price: number; image: string } | null;
}

export interface MyReel {
  id: number;
  file: string;
  caption: string;
  seconds: number;
  views: number;
  reports: number;
  status: "live" | "hidden";
  productId: number | null;
  createdAt: string;
  video?: string;
}

export const reelUrl = (path: string) => `${API_URL}${path}`;
export const reelFileUrl = (file: string) => `${API_URL}/store/reel-files/${file}`;

const auth = () => ({ Authorization: `Bearer ${getAccessToken()}` });

async function answer<T>(response: Response, fallback: string): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? fallback);
  return data as T;
}

export async function loadFeed(before?: number) {
  const response = await fetch(`/api/store/reels${before ? `?before=${before}` : ""}`, { headers: auth() });
  return answer<{ reels: Reel[]; next: number | null }>(response, "Reels could not be loaded.");
}

export interface ReelComment {
  id: number;
  author: string;
  text: string;
  createdAt: string;
  mine: boolean;
  canDelete: boolean;
  fromShop: boolean;
}

export async function likeReel(id: number, on: boolean) {
  const response = await fetch(`/api/store/reels/${id}/like`, { method: on ? "POST" : "DELETE", headers: auth() });
  return answer<{ liked: boolean; likes: number }>(response, "The like was not saved.");
}

export async function loadComments(id: number, before?: number) {
  const response = await fetch(`/api/store/reels/${id}/comments${before ? `?before=${before}` : ""}`, { headers: auth() });
  return answer<{ comments: ReelComment[]; next: number | null }>(response, "Comments could not be loaded.");
}

export async function addComment(id: number, text: string) {
  const response = await fetch(`/api/store/reels/${id}/comments`, { method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
  return answer<{ id: number; comments: number }>(response, "The comment was not sent.");
}

export async function removeComment(commentId: number) {
  await answer(await fetch(`/api/store/reels/comments/${commentId}`, { method: "DELETE", headers: auth() }), "The comment was not deleted.");
}

export const countView = (id: number) => void fetch(`/api/store/reels/${id}/view`, { method: "POST", headers: auth() }).catch(() => undefined);

export async function reportReel(id: number, reason: string) {
  const response = await fetch(`/api/store/reels/${id}/report`, { method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
  await answer(response, "The report was not sent.");
}

export async function myReels() {
  return answer<MyReel[]>(await fetch("/api/seller/reels", { headers: auth() }), "Your reels could not be loaded.");
}

export async function deleteReel(id: number) {
  await answer(await fetch(`/api/seller/reels/${id}`, { method: "DELETE", headers: auth() }), "The reel was not deleted.");
}

export async function uploadReel(video: Blob, details: { caption: string; productId?: number; seconds: number }) {
  const query = new URLSearchParams({ caption: details.caption, seconds: String(Math.round(details.seconds)) });
  if (details.productId) query.set("productId", String(details.productId));
  const response = await fetch(`/api/seller/reels?${query}`, { method: "POST", headers: { ...auth(), "Content-Type": video.type || "video/mp4" }, body: video });
  return answer<{ id: number }>(response, "The reel was not saved.");
}

/** How long a video file is, read from the file itself. */
export function videoLength(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = document.createElement("video");
    const url = URL.createObjectURL(file);
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(probe.duration) ? probe.duration : 0);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That video cannot be opened."));
    };
    probe.src = url;
  });
}

/**
 * A big phone video is played once into a recorder at a lower quality, which makes it small.
 * It takes as long as the video lasts. A small video is sent as it is.
 */
export async function shrinkVideo(file: File, seconds: number, onProgress: (done: number) => void): Promise<Blob> {
  if (file.size <= 12 * 1024 * 1024) return file;
  const video = document.createElement("video") as HTMLVideoElement & { captureStream?: () => MediaStream };
  const url = URL.createObjectURL(file);
  video.src = url;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("That video cannot be opened."));
    });
    if (!video.captureStream || typeof MediaRecorder === "undefined") throw new Error("Choose a video under 25 MB; this phone cannot make it smaller.");
    const stream = video.captureStream();
    const type = ["video/webm;codecs=vp8,opus", "video/webm"].find((candidate) => MediaRecorder.isTypeSupported(candidate));
    if (!type) throw new Error("Choose a video under 25 MB; this phone cannot make it smaller.");
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1_500_000, audioBitsPerSecond: 64_000 });
    const parts: Blob[] = [];
    recorder.ondataavailable = (event) => event.data.size && parts.push(event.data);
    const finished = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(parts, { type: "video/webm" }));
    });
    video.ontimeupdate = () => onProgress(Math.min(1, video.currentTime / Math.max(1, seconds)));
    video.onended = () => recorder.stop();
    recorder.start(1000);
    await video.play();
    return await finished;
  } finally {
    video.pause();
    URL.revokeObjectURL(url);
  }
}
