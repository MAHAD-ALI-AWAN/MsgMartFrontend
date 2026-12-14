import { getCountry } from "@/lib/country";
import { getAccessToken } from "@/lib/session";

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
  emergencyContact: string;
  extra: Record<string, string>;
  createdAt: string;
  decidedAt: string | null;
}

export type PhotoKind = "face" | "id";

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
];

export async function riderApi<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await fetch(`/api/riders/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}`, "X-Country": getCountry().code },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "That did not work. Try again.");
  return data as T;
}
