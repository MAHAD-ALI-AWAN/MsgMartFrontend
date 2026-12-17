// "@mart" in a group: the AI reads the discussion and answers everyone.
import type { ChatMessageItem, ChatProductCard, ChatThreadItem } from "@/data/chats";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

/** What travels with the AI's answer, encrypted like any other message. */
export interface MartAnswer {
  /** What the group had agreed on; the memory for the next call. */
  summary: string;
  /** How many messages were read. */
  read: number;
  decides?: string;
  drop?: string;
  products: ChatProductCard[];
}

const MENTION = /(^|\s)@mart\b/i;
export const mentionsMart = (text: string) => MENTION.test(text);

const MAX_LINES = 60;
const MAX_TRANSCRIPT = 6000;
// Up to six from shops and three used ones.
const MAX_PRODUCTS = 9;
// A message to one device may not pass the server's size limit once encrypted.
const MAX_BYTES = 9500;

/**
 * The recent chat, with the AI's earlier answers in their places, so that a
 * short reply such as "50k" is read together with the question it answers.
 * Phone numbers are never sent to the AI.
 */
export function martCall(thread: ChatThreadItem, myId: number, latest: string) {
  const members = thread.members ?? [];
  const nameOf = (userId: number) => {
    const index = members.findIndex((member) => member.userId === userId);
    return members[index]?.name || `Member ${index + 1}`;
  };
  const said = thread.messages
    .map((message) => (message.transcript && !message.text ? { ...message, text: `(voice) ${message.transcript}` } : message))
    .filter((message) => message.text && !message.deleted && !message.error && !message.text.startsWith("📞"))
    .map((message) => {
      const who = message.mart ? "MsgMart" : nameOf(message.sender === "buyer" ? myId : (message.from ?? 0));
      return `${who}: ${message.text.slice(0, 500)}`;
    });
  const lines = [...said, `${nameOf(myId)}: ${latest.slice(0, 500)}`].slice(-MAX_LINES);
  // The newest messages matter most, so the oldest go first.
  while (lines.length > 1 && lines.join("\n").length > MAX_TRANSCRIPT) lines.shift();

  // The last answer that showed something; a plain reply in between changes nothing.
  const last = thread.messages.findLast((message) => message.mart && message.products?.length) ?? thread.messages.findLast((message) => message.mart);
  const asked = latest.replace(new RegExp(MENTION, "gi"), " ").trim();
  return {
    read: lines.filter((line) => !line.startsWith("MsgMart: ")).length,
    body: {
      request: (asked || said.findLast((line) => !line.startsWith("MsgMart: "))?.replace(/^[^:]*: /, "") || latest).slice(0, 500),
      transcript: lines.join("\n"),
      summary: last?.mart?.summary || undefined,
      products: last?.products?.map((product) => product.name.slice(0, 160)),
    },
  };
}

const str = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const num = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);
// Links come from another member, so only web addresses are ever kept.
const link = (value: unknown) => (typeof value === "string" && /^https:\/\//i.test(value) && value.length <= 500 ? value : undefined);

/** Makes an answer safe to show and small enough to send. */
export function cleanMart(value: unknown): MartAnswer | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Partial<MartAnswer>;
  const products = (Array.isArray(raw.products) ? raw.products : []).slice(0, MAX_PRODUCTS).map((product, index) => ({
    id: `mart-${index}-${str(product?.id, 60)}`,
    category: str(product?.category, 30) || undefined,
    name: str(product?.name, 120),
    seller: str(product?.seller, 40),
    price: num(product?.price),
    originalPrice: num(product?.originalPrice) || undefined,
    currency: str(product?.currency, 8) || "PKR",
    stockLabel: str(product?.stockLabel, 40),
    specSummary: str(product?.specSummary, 100),
    qualityReason: str(product?.qualityReason, 100) || undefined,
    sourceUrl: link(product?.sourceUrl),
    imageUrls: [link(product?.imageUrls?.[0])].filter((url): url is string => Boolean(url)),
    rating: num(product?.rating) || undefined,
    reviewCount: num(product?.reviewCount) || undefined,
    checks: (Array.isArray(product?.checks) ? product.checks : [])
      .slice(0, 6)
      .map((check) => ({ who: str(check?.who, 30), need: str(check?.need, 30), ok: check?.ok === true }))
      .filter((check) => check.who && check.need),
  }));
  const answer = { summary: str(raw.summary, 400), read: num(raw.read), decides: str(raw.decides, 80) || undefined, drop: str(raw.drop, 100) || undefined, products };
  while (answer.products.length && new TextEncoder().encode(JSON.stringify(answer)).length > MAX_BYTES) {
    // Shop items are cut first, so that the used ones still reach the group.
    const shop = answer.products.findLastIndex((product) => product.seller !== "OLX");
    const shops = answer.products.filter((product) => product.seller !== "OLX").length;
    answer.products.splice(shop >= 0 && shops > 3 ? shop : answer.products.length - 1, 1);
  }
  return answer;
}

export async function askMart(thread: ChatThreadItem, myId: number, latest: string, image?: string): Promise<Pick<ChatMessageItem, "text" | "mart" | "products">> {
  const { body, read } = martCall(thread, myId, latest);
  const response = await apiFetch("/api/ai/group", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
    body: JSON.stringify({ ...body, image }),
  });
  if (!response.ok) throw new Error(response.status === 429 ? "MsgMart was asked too often. Wait a minute." : "MsgMart could not answer. Please try again.");
  const data = (await response.json()) as { summary?: string; message: { text?: string; products?: ChatProductCard[] } };
  const mart = cleanMart({ summary: data.summary, read, products: data.message.products })!;
  const text = data.message.text || `Here ${mart.products.length === 1 ? "is 1 option" : `are ${mart.products.length} options`}.`;
  return { text: text.slice(0, 900), mart, products: mart.products };
}
