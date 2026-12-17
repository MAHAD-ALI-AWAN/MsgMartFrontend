import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

/** Calls one of the small AI tools: Scam Shield, Group Deal, a tied vote or a voice note. */
export async function aiTool<T>(tool: "shield" | "deal" | "pick" | "transcribe" | "sell" | "gift" | "rates", body: unknown): Promise<T> {
  const response = await apiFetch(`/api/ai/${tool}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { message?: string | string[] };
  if (response.ok) return data;
  if (response.status === 401) throw new Error("Please sign in again.");
  if (response.status === 429) throw new Error("Too many tries. Wait a minute.");
  // A refused form lists every reason.
  const reason = [data.message].flat().filter(Boolean).join(". ");
  throw new Error(reason || "The AI service is unavailable.");
}
