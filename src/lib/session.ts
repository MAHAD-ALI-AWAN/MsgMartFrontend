import { readStored, removeStored, useStoredState, writeStored } from "@/lib/local-store";

export interface Session {
  phone: string;
  accessToken: string;
  userId?: number;
  username?: string;
  email?: string;
  /** False until the account has a real (not placeholder) phone number. */
  phoneSet?: boolean;
}

const SESSION_KEY = "msgmart:session";
/** Set at sign-in when the person says this phone should be linked by one they already use. */
export const LINK_KEY = "msgmart:link-device";

export function saveSession(session: Session) {
  writeStored<Session>(SESSION_KEY, session);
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

/** Storage namespace: each account gets its own data, kept even once a placeholder phone is replaced. */
export function userKeyOf(session: Session | null): string {
  if (session?.userId) return `u${session.userId}`;
  const digits = session?.phone.replace(/\D/g, "");
  return digits ? digits : "guest";
}

export function storeKey(userKey: string, name: string): string {
  return `msgmart:v1:${userKey}:${name}`;
}

export function getAccessToken(): string {
  return getSession()?.accessToken ?? "";
}
