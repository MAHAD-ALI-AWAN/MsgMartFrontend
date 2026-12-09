// Choices and records that live only on this device.

export interface Settings {
  readReceipts: boolean;
  /** Seconds new one-to-one chats start with for disappearing messages; 0 for off. */
  defaultTimer?: number;
}
export const DEFAULT_SETTINGS: Settings = { readReceipts: true, defaultTimer: 0 };

/** The disappearing-message choices, as in a chat's menu. */
export const TIMER_CHOICES = [
  { seconds: 0, label: "Off" },
  { seconds: 86400, label: "24 hours" },
  { seconds: 604800, label: "7 days" },
  { seconds: 7776000, label: "90 days" },
] as const;

/** Who sees my last seen or photo; kept on the server, which enforces it. */
export type Visibility = "contacts" | "nobody";
export interface Privacy {
  lastSeen: Visibility;
  photo: Visibility;
}

export interface CallRecord {
  id: string;
  /** The chat the call belongs to. */
  threadId: string;
  video: boolean;
  outgoing: boolean;
  missed: boolean;
  at: number;
}
export const NO_CALLS: CallRecord[] = [];
