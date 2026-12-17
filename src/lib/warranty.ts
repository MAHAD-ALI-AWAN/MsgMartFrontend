import { apiFetch } from "@/lib/api-client";
// Receipts and warranty dates.
export interface Warranty {
  id: string;
  name: string;
  seller: string;
  price: number;
  /** YYYY-MM-DD */
  boughtOn: string;
  months: number;
  hasReceipt: boolean;
  /** Where the uploaded photo is read from. */
  receiptUrl?: string;
}

export const NO_WARRANTIES: Warranty[] = [];
export const REMIND_DAYS = 14;

export function expiresOn(item: Pick<Warranty, "boughtOn" | "months">): Date {
  const [year, month, day] = item.boughtOn.split("-").map(Number);
  const end = new Date(year, month - 1 + item.months, day);
  // 31 January plus a month is the end of February, not early March.
  if (end.getDate() !== day) end.setDate(0);
  return end;
}

export const daysLeft = (item: Pick<Warranty, "boughtOn" | "months">, now = new Date()) =>
  Math.round((expiresOn(item).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);

export const receiptKey = (id: string) => `receipt-${id}`;

/** Sends a JPEG data URL to the account and returns its address. */
export async function uploadReceipt(image: string, token: string): Promise<string> {
  const response = await apiFetch("/api/warranties/receipts", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ image }),
  });
  const data = (await response.json().catch(() => ({}))) as { url?: string };
  if (!response.ok || !data.url) throw new Error("The photo could not be uploaded.");
  return data.url;
}
