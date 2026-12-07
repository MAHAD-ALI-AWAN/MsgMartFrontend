import type { ChatOrder } from "@/data/chats";

export interface TrackStep {
  key: "confirmed" | "packed" | "shipped" | "out" | "delivered";
  label: string;
  /** When the step happens, as a fraction of the delivery window. */
  at: number;
}

export const TRACK_STEPS: TrackStep[] = [
  { key: "confirmed", label: "Order confirmed", at: 0 },
  { key: "packed", label: "Packed", at: 0.1 },
  { key: "shipped", label: "Shipped", at: 0.3 },
  { key: "out", label: "Out for delivery", at: 0.8 },
  { key: "delivered", label: "Delivered", at: 1 },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export interface TimelineStep extends TrackStep {
  /** Epoch ms. */
  time: number;
}

export function orderTimeline(order: ChatOrder): TimelineStep[] {
  const start = Date.parse(order.createdAt);
  const span = Math.max(order.deliveryDays, 1) * DAY_MS;
  return TRACK_STEPS.map((step) => ({ ...step, time: start + step.at * span }));
}

/** Index of the latest step reached at `now`. */
export function currentStepIndex(order: ChatOrder, now: number): number {
  const timeline = orderTimeline(order);
  let index = 0;
  timeline.forEach((step, i) => {
    if (step.time <= now) index = i;
  });
  return index;
}

/**
 * Demo helper: a new `createdAt` that moves the order to its next step
 * right now, or null when it is already delivered.
 */
export function advancedCreatedAt(
  order: ChatOrder,
  now: number
): string | null {
  const timeline = orderTimeline(order);
  const next = timeline.find((step) => step.time > now);
  if (!next) return null;
  const shift = next.time - now + 1000;
  return new Date(Date.parse(order.createdAt) - shift).toISOString();
}
