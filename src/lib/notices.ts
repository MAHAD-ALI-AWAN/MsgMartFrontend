// The person's bell: the latest notes about their orders, returns, shop and rider requests (kept by the server).
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

export interface Notice {
  id: number;
  title: string;
  body: string;
  url: string;
  createdAt: string;
  readAt: string | null;
}
export interface NoticeList {
  unread: number;
  rows: Notice[];
}

async function call(path: string, method = "GET") {
  const response = await apiFetch(`/api/push/${path}`, { method, headers: { Authorization: `Bearer ${getAccessToken()}` } });
  if (!response.ok) throw new Error("Could not load notifications.");
  return (await response.json()) as NoticeList;
}

export const loadNotices = () => call("notices");
export const readNotices = () => call("notices/read", "PUT");
