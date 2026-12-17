import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

export type CaseRole = "buyer" | "seller" | "rider";
export type CaseStatus = "open" | "answered" | "resolved" | "rejected";

export interface HelpCase {
  id: number;
  role: CaseRole;
  topic: string;
  topicLabel: string;
  orderId: number;
  reference: string;
  message: string;
  hasPhoto: boolean;
  status: CaseStatus;
  reply: string;
  byAi?: boolean;
  createdAt: string;
}

/** What each kind of person can report about a payment. */
export const TOPICS: Record<CaseRole, Array<{ id: string; label: string }>> = {
  buyer: [
    { id: "card-failed", label: "My card payment failed, or money was taken but no order" },
    { id: "refund", label: "My order was cancelled and I did not get my money back" },
    { id: "other", label: "Another payment problem" },
  ],
  seller: [
    { id: "shop-payment", label: "MsgMart has not paid my shop for a delivered order" },
    { id: "commission", label: "My commission payment was rejected or not counted" },
    { id: "card-failed", label: "A buyer says they paid by card but I see no payment" },
    { id: "other", label: "Another payment problem" },
  ],
  rider: [
    { id: "rider-payment", label: "MsgMart has not paid my earnings, or did not count my payment" },
    { id: "other", label: "Another payment problem" },
  ],
};

export async function supportApi<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await apiFetch(`/api/support/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "That did not work. Try again.");
  return data as T;
}
