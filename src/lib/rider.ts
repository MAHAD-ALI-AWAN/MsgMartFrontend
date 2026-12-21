import { getCountry } from "@/lib/country";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

export interface RiderRule {
  countryCode: string;
  enabled: boolean;
  idLabel: string;
  idExample: string;
  requireFace: boolean;
  requireIdPhoto: boolean;
  requireLicense: boolean;
  vehicleTypes: string[];
  extraFields: string[];
  minAge: number;
}

export interface RiderApplication {
  status: "pending" | "approved" | "rejected";
  adminNote: string;
  fullName: string;
  idNumber: string;
  birthDate: string;
  city: string;
  address: string;
  vehicleType: string;
  vehicleNumber: string;
  licenseNumber: string;
  licenseExpiry?: string;
  registrationOwner?: string;
  chassisNumber?: string;
  emergencyContact: string;
  extra: Record<string, string>;
  createdAt: string;
  decidedAt: string | null;
}

export type PhotoKind = "face" | "face-left" | "face-right" | "id" | "id-back" | "license" | "vehicle" | "registration";

export interface RiderState {
  rule: RiderRule;
  photos: Record<PhotoKind, boolean>;
  application: RiderApplication | null;
}

/** The movements asked in the live face scan: the server accepts only these. */
export const FACE_CHALLENGES: Array<{ id: string; text: string }> = [
  { id: "turn-left", text: "Slowly turn your head to the left" },
  { id: "turn-right", text: "Slowly turn your head to the right" },
  { id: "smile", text: "Smile" },
  { id: "look-up", text: "Look up, then back at the camera" },
  { id: "blink-twice", text: "Blink twice" },
  { id: "turn-both", text: "Look straight, then turn your head left and right" },
];

export async function riderApi<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await apiFetch(`/api/riders/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}`, "X-Country": getCountry().code },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "That did not work. Try again.");
  return data as T;
}

/** A receipt as a picture URL for this page (the request needs the sign-in). */
export async function riderReceiptUrl(kind: "rider-pay" | "rider-in", key: string) {
  const response = await apiFetch(`/api/riders/receipts/${kind}/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  if (!response.ok) throw new Error("The receipt could not be opened.");
  return URL.createObjectURL(await response.blob());
}

/** One order on the road with the rider. */
export interface Delivery {
  id: number;
  /** The same for every order of one trip from several shops. */
  bundleId?: string | null;
  /** Set on the one card that stands for a whole trip: the ids of every order in it. */
  parts?: number[];
  customerName: string;
  contact: string;
  address: string;
  city: string;
  items: number;
  total: number;
  /** Cash the rider takes at the door; 0 when the buyer paid by card. */
  collect: number;
  accepted: boolean;
  /** Five wrong delivery codes: only MsgMart support can finish or unlock it. */
  doorLocked?: boolean;
  /** When it locked: the rider has 5 minutes from then to reach admin support. */
  doorLockedAt?: string | null;
  /** The rider already reached out. */
  doorContacted?: boolean;
  /** The buyer's shared place; only after the rider accepts. */
  dest: { lat: number; lng: number } | null;
  /** The delivery window the buyer picked, if any. */
  slotFrom?: string | null;
  slotTo?: string | null;
}

export interface Deliveries {
  rider: boolean;
  sharing?: boolean;
  /** On duty: the phone shares its place even with no order. */
  onDuty?: boolean;
  /** Locked orders the buyer or staff settled in the last hour: the rider still sees what happened. */
  lockedSettled?: Array<{ id: number; customerName: string; by: 'buyer' | 'support'; at: string | null; contacted: boolean; needsContact?: boolean; lockedAt?: string | null }>;
  orders: Delivery[];
  /** A trip from several shops: where to go first, second, and so on. */
  route?: { bundleId: string; stops: Array<{ step: number; orderId: number; shop: string; address: string; place: { lat: number; lng: number } | null; items: number }> } | null;
}

/** One delivered shop cash order whose cash the rider still has to hand to MsgMart. */
export interface SplitRow {
  orderId: number;
  shop: string;
  cash: number;
  keeps: number;
  msgmartAmount: number;
}

export interface MoneySummary {
  toGive: { total: number; orders: number };
  /** The cash a rider may hold before they must pay MsgMart (0 = no limit). */
  limit: number;
  given: { total: number; orders: number; confirmed: number };
  keptCharge: number;
  msgmartOwesYou: number;
  youOweMsgmart: number;
}

export interface Split {
  summary?: MoneySummary;
  on: boolean;
  msgmart: { method: string; account: string; name: string } | null;
  rows: SplitRow[];
}

/** An order staff sent to the riders on duty; the first to accept it takes it. */
export interface AvailableOrder {
  id: number;
  /** The shop to collect from. */
  pickup: string;
  /** More than 1: one trip collecting from this many shops. */
  shops?: number;
  dropCity: string;
  items: number;
  earn: number;
  collect: number;
  slotFrom: string | null;
  slotTo: string | null;
  /** How far the shop is from the rider now; null when either place is unknown. */
  km: number | null;
}

/** What the buyer is shown of their order's delivery. */
export interface Tracking {
  mode: "shop" | "msgmart";
  live: boolean;
  status?: string;
  rider?: { name: string; vehicle: string } | null;
  lat?: number;
  lng?: number;
  updatedAt?: string;
  stale?: boolean;
  /** About how many minutes until the rider arrives (a guess from their speed); missing when unknown. */
  etaMinutes?: number;
  accepted?: boolean;
  /** Sent to riders and nobody has taken it yet: how far the search has widened. */
  searching?: { since: string; wave: number; radiusKm: number | null; rings: Array<number | null> };
  /** The place the buyer shared when ordering. */
  dest?: { lat: number; lng: number } | null;
}

/** What the rider earned and holds, and the money that has changed hands since. */
export interface RiderMoney {
  delivered: number;
  earned: number;
  cash: number;
  paidOut: number;
  paidIn: number;
  /** Above zero MsgMart owes the rider; below zero the rider owes MsgMart. */
  net: number;
  orders: Array<{ id: number; customerName: string; receivedBy: string | null; deliveredAt: string | null; earn: number; cash: number; counted: boolean }>;
  payments: Array<{ id: number; direction: "out" | "in"; amount: number; method: string; note: string; reference?: string; hasReceipt?: boolean; createdAt: string; reversed: boolean }>;
}

/** One way the rider accepts being paid. */
export interface PayoutOption {
  method: "bank" | "jazzcash" | "easypaisa";
  name: string;
  account: string;
  bank: string;
}

/** All the ways the rider accepts being paid. */
export interface Payout {
  options: PayoutOption[];
}
