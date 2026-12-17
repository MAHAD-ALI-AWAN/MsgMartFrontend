import { getAccessToken } from "@/lib/session";
import type { Api } from "./engine";
import { apiFetch } from "@/lib/api-client";

export const messagesApi: Api = async <T>(path: string, body?: unknown): Promise<T> => {
  const response = await apiFetch(`/api/messages/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: unknown };
  if (!response.ok) {
    throw new Error(typeof data.message === "string" ? data.message : `Request failed (${response.status})`);
  }
  return data as T;
};
