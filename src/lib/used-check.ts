import { getCountry } from "@/lib/country";
// Checking a used phone or laptop: what to look at, and what it should cost.

export type Kind = "phone" | "laptop";
export type Condition = "excellent" | "good" | "rough";

export const CHECKS: Record<Kind, string[]> = {
  phone: [
    "IMEI on the box matches the one shown by *#06#",
    "Screen: no lines, dead spots or yellow patches; touch works everywhere",
    "Battery health (iPhone: Settings > Battery)",
    "Front and back cameras, flash and video",
    "Speakers, microphone and a test call with your SIM",
    "Face ID or fingerprint works",
    "Charging port, buttons, Wi-Fi and Bluetooth",
    "Seller signs out of iCloud or Google account in front of you",
  ],
  laptop: [
    "Processor, RAM and storage match the ad (check in system settings)",
    "Screen: no lines, dead pixels or flicker",
    "Battery health report and charging with its charger",
    "Every key and the touchpad",
    "All ports, Wi-Fi, camera and speakers",
    "Hinges are firm; no cracks or missing screws",
    "No heavy heat or fan noise after 10 minutes",
    "No BIOS password, work lock or someone else's account",
  ],
};

export const CONDITIONS: Array<{ id: Condition; label: string }> = [
  { id: "excellent", label: "Like new" },
  { id: "good", label: "Good" },
  { id: "rough", label: "Rough" },
];

/** Share of the new price: a rule of thumb, not market data. */
const SHARE: Record<Condition, [number, number]> = { excellent: [0.65, 0.75], good: [0.5, 0.65], rough: [0.35, 0.5] };

const round = (value: number) => Math.round(value / 500) * 500;

export function fairRange(newPrice: number, condition: Condition) {
  const [low, high] = SHARE[condition];
  return { low: round(newPrice * low), high: round(newPrice * high) };
}

export const bargainMessage = (item: string, range: { low: number; high: number }) =>
  `Assalam o alaikum, ${item} mein interest hai. Condition dekh kar ${getCountry().currency} ${range.low.toLocaleString("en-US")} se ${range.high.toLocaleString("en-US")} theek lagta hai. Kya aap is mein de saktay hain?`;

/** 15 digits with a correct Luhn check digit. */
export function validImei(imei: string) {
  if (!/^\d{15}$/.test(imei)) return false;
  const sum = [...imei].reduce((total, digit, index) => {
    const value = Number(digit) * (index % 2 ? 2 : 1);
    return total + (value > 9 ? value - 9 : value);
  }, 0);
  return sum % 10 === 0;
}
