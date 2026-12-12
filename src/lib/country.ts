// Which country the app is for: its money, phone code and ways to pay. The list comes from the server
// (the admin panel adds countries); the person's country is picked from the phone's time zone unless they chose one.
import { useSyncExternalStore } from "react";
import { readStored, writeStored } from "@/lib/local-store";

export interface Country {
  code: string;
  name: string;
  currency: string;
  dialCode: string;
  phoneExample: string;
  timezones: string[];
  codEnabled: boolean;
  cardEnabled: boolean;
  /** The price-search, scam-check, used-item and installment tools, which look at Pakistani shops and pages. */
  marketTools: boolean;
  isDefault: boolean;
}

/** Used until the list arrives, and if it never does: where MsgMart starts. */
export const PAKISTAN: Country = {
  code: "PK",
  name: "Pakistan",
  currency: "PKR",
  dialCode: "+92",
  phoneExample: "+92 300 1234567",
  timezones: ["Asia/Karachi"],
  codEnabled: true,
  cardEnabled: true,
  marketTools: true,
  isDefault: true,
};

const LIST_KEY = "msgmart:countries";
/** What the person chose themselves, as a country code. Empty means "from the time zone". */
const CHOICE_KEY = "msgmart:country-choice";
const listeners = new Set<() => void>();

/** The country to use: the person's choice, else the one whose time zones hold the phone's, else the default. */
export function pickCountry(list: Country[], choice: string, zone: string): Country {
  const chosen = choice && list.find((country) => country.code === choice);
  if (chosen) return chosen;
  return list.find((country) => country.timezones.includes(zone)) ?? list.find((country) => country.isDefault) ?? list[0] ?? PAKISTAN;
}

function deviceZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

export function countries(): Country[] {
  const list = readStored<Country[]>(LIST_KEY, []);
  return list.length ? list : [PAKISTAN];
}

export function getCountry(): Country {
  return pickCountry(countries(), readStored<string>(CHOICE_KEY, ""), deviceZone());
}

/** The countries the person can choose between, as the server last told. */
export function saveCountries(list: Country[]) {
  writeStored(LIST_KEY, list);
  listeners.forEach((listener) => listener());
}

export function chooseCountry(code: string) {
  writeStored(CHOICE_KEY, code);
  listeners.forEach((listener) => listener());
}

export function chosenCountry(): string {
  return readStored<string>(CHOICE_KEY, "");
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The country, for components that show it. Changes when the list or the choice does. */
export function useCountry(): Country {
  const code = useSyncExternalStore(subscribe, () => getCountry().code, () => PAKISTAN.code);
  return countries().find((country) => country.code === code) ?? PAKISTAN;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

/** Fetches the list of countries; a failure keeps whatever was saved. */
export async function refreshCountries(): Promise<void> {
  try {
    const response = await fetch(`${API_URL}/countries`);
    if (!response.ok) return;
    const data = (await response.json()) as { countries?: Country[] };
    if (Array.isArray(data.countries) && data.countries.length) saveCountries(data.countries);
  } catch {
    // Offline: the saved list stays.
  }
}
