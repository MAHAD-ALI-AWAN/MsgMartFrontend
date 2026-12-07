import { readStored, removeStored, useStoredState, writeStored } from "@/lib/local-store";

export interface Session {
  phone: string;
  accessToken: string;
  userId?: number;
}

const SESSION_KEY = "msgmart:session";

export function saveSession(phone: string, accessToken?: string, userId?: number) {
  writeStored<Session>(SESSION_KEY, { phone, accessToken: accessToken ?? "", userId });
}

export function clearSession() {
  removeStored(SESSION_KEY);
}

export function getSession(): Session | null {
  return readStored<Session | null>(SESSION_KEY, null);
}

export function useSession(): Session | null {
  return useStoredState<Session | null>(SESSION_KEY, null)[0];
}

/** Storage namespace: each logged-in phone gets its own data. */
export function userKeyOf(session: Session | null): string {
  const digits = session?.phone.replace(/\D/g, "");
  return digits ? digits : "guest";
}

export function storeKey(userKey: string, name: string): string {
  return `msgmart:v1:${userKey}:${name}`;
}

export function getAccessToken(): string {
  return getSession()?.accessToken ?? "";
}
