// Choices and records that live only on this device.

export interface Settings {
  readReceipts: boolean;
}
export const DEFAULT_SETTINGS: Settings = { readReceipts: true };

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
