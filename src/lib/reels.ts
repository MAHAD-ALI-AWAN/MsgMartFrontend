// Short videos from shops and users: the types, and the upload.
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

/** The video is sent exactly as the phone made it: re-recording it in the browser dropped most frames. */
export const MAX_REEL_BYTES = 55 * 1024 * 1024;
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
  /** null when a person posted it as themselves. */
  shop: { id: number; name: string; emoji: string } | null;
  author: string;
  /** The person's profile photo, or "" (shops show their emoji). */
  avatar: string;
  /** The person who posted it, or null for a shop's reel. */
  creatorId: number | null;
  /** Whether you follow that person. */
  followed: boolean;
  /** The blue tick: given by MsgMart. */
  verified: boolean;
  mine: boolean;
  product: { id: number; name: string; price: number; image: string; shopId: number } | null;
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

export async function loadFeed(before?: number, following = false) {
  const query = new URLSearchParams({ ...(before ? { before: String(before) } : {}), ...(following ? { following: "1" } : {}) }).toString();
  const response = await apiFetch(`/api/store/reels${query ? `?${query}` : ""}`, { headers: auth() });
  return answer<{ reels: Reel[]; next: number | null }>(response, "Reels could not be loaded.");
}

export interface ReelComment {
  id: number;
  author: string;
  avatar: string;
  text: string;
  createdAt: string;
  mine: boolean;
  canDelete: boolean;
  fromShop: boolean;
  fromAuthor: boolean;
}

export interface ProfileData {
  name: string;
  avatar: string;
  followers: number;
  verified: boolean;
  reels: ProfileReel[];
}

export interface ProfileReel {
  id: number;
  video: string;
  caption: string;
  views: number;
  likes: number;
  comments: number;
  status: "live" | "hidden";
}

export async function likeReel(id: number, on: boolean) {
  const response = await apiFetch(`/api/store/reels/${id}/like`, { method: on ? "POST" : "DELETE", headers: auth() });
  return answer<{ liked: boolean; likes: number }>(response, "The like was not saved.");
}

export async function loadComments(id: number, before?: number) {
  const response = await apiFetch(`/api/store/reels/${id}/comments${before ? `?before=${before}` : ""}`, { headers: auth() });
  return answer<{ comments: ReelComment[]; next: number | null }>(response, "Comments could not be loaded.");
}

export async function addComment(id: number, text: string) {
  const response = await apiFetch(`/api/store/reels/${id}/comments`, { method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
  return answer<{ id: number; comments: number }>(response, "The comment was not sent.");
}

export async function removeComment(commentId: number) {
  await answer(await apiFetch(`/api/store/reels/comments/${commentId}`, { method: "DELETE", headers: auth() }), "The comment was not deleted.");
}

export const countView = (id: number) => void apiFetch(`/api/store/reels/${id}/view`, { method: "POST", headers: auth() }).catch(() => undefined);

export async function reportReel(id: number, reason: string) {
  const response = await apiFetch(`/api/store/reels/${id}/report`, { method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
  await answer(response, "The report was not sent.");
}

export async function myReels() {
  return answer<MyReel[]>(await apiFetch("/api/seller/reels", { headers: auth() }), "Your reels could not be loaded.");
}

export async function deleteReel(id: number) {
  await answer(await apiFetch(`/api/seller/reels/${id}`, { method: "DELETE", headers: auth() }), "The reel was not deleted.");
}

export async function uploadReel(video: Blob, details: { caption: string; productId?: number; seconds: number }) {
  const query = new URLSearchParams({ caption: details.caption, seconds: String(Math.round(details.seconds)) });
  if (details.productId) query.set("productId", String(details.productId));
  const response = await apiFetch(`/api/seller/reels?${query}`, { method: "POST", headers: { ...auth(), "Content-Type": video.type || "video/mp4" }, body: video });
  return answer<{ id: number }>(response, "The reel was not saved.");
}

export async function loadMyProfile() {
  return answer<ProfileData>(await apiFetch("/api/store/reels/mine", { headers: auth() }), "Your reels could not be loaded.");
}

export async function loadCreator(creatorId: number) {
  return answer<ProfileData & { following: boolean; mine: boolean; blocked: boolean }>(await apiFetch(`/api/store/reels/creators/${creatorId}`, { headers: auth() }), "This profile could not be loaded.");
}

export async function followCreator(creatorId: number, on: boolean) {
  const response = await apiFetch(`/api/store/reels/creators/${creatorId}/follow`, { method: "PUT", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ on }) });
  return answer<{ following: boolean; followers: number }>(response, "That did not work.");
}

/** Blocking hides that person's reels and comments from you. */
export async function blockCreator(creatorId: number, on: boolean) {
  const response = await apiFetch(`/api/store/reels/creators/${creatorId}/block`, { method: "PUT", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ on }) });
  return answer<{ blocked: boolean }>(response, "That did not work.");
}

export async function blockedCreators() {
  return answer<{ creatorId: number; name: string }[]>(await apiFetch("/api/store/reels/blocked", { headers: auth() }), "The list could not be loaded.");
}

/** How long one viewing lasted, so its creator can see an average. */
export const reelWatched = (id: number, seconds: number) =>
  void apiFetch(`/api/store/reels/${id}/watched`, { method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ seconds }) }).catch(() => undefined);

export interface ReelInsights {
  views: number;
  likes: number;
  comments: number;
  averageSeconds: number;
  seconds: number;
  hasProduct: boolean;
  productOpens: number;
  sales: number;
}

export async function reelInsights(id: number) {
  return answer<ReelInsights>(await apiFetch(`/api/store/reels/${id}/insights`, { headers: auth() }), "The numbers could not be loaded.");
}

export async function deleteMyReel(id: number) {
  await answer(await apiFetch(`/api/store/reels/${id}`, { method: "DELETE", headers: auth() }), "The reel was not deleted.");
}

/** A product anyone may show in their reel, and what they earn when it sells. */
export interface PromotableProduct {
  id: number;
  name: string;
  price: number;
  image: string;
  shop: string;
  percent: number;
  earn: number;
}

export async function promotableProducts() {
  return answer<PromotableProduct[]>(await apiFetch("/api/store/reels/products", { headers: auth() }), "Products could not be loaded.");
}

export interface CreatorEarnings {
  pending: number;
  earned: number;
  paid: number;
  owed: number;
  sales: Array<{ id: number; product: string; amount: number; state: "pending" | "earned" | "cancelled"; createdAt: string }>;
}

export async function creatorEarnings() {
  return answer<CreatorEarnings>(await apiFetch("/api/store/reels/earnings", { headers: auth() }), "Your earnings could not be loaded.");
}

/** Tells the server the product was opened from this reel, so its creator is credited. */
export const productClicked = (reelId: number) => apiFetch(`/api/store/reels/${reelId}/product-click`, { method: "POST", headers: auth() }).catch(() => undefined);

export async function postReel(video: Blob, details: { caption: string; seconds: number; productId?: number }) {
  const query = new URLSearchParams({ caption: details.caption, seconds: String(Math.round(details.seconds)) });
  if (details.productId) query.set("productId", String(details.productId));
  const response = await apiFetch(`/api/store/reels?${query}`, { method: "POST", headers: { ...auth(), "Content-Type": video.type || "video/mp4" }, body: video });
  return answer<{ id: number }>(response, "The reel was not shared.");
}

export async function followedShops() {
  return answer<number[]>(await apiFetch("/api/store/shops/following", { headers: auth() }), "");
}

export async function followShop(shopId: number, on: boolean) {
  const response = await apiFetch(`/api/store/shops/${shopId}/follow`, { method: "PUT", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify({ on }) });
  await answer(response, "That did not work.");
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
