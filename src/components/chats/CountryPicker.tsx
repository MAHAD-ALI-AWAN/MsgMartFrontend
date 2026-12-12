"use client";

import { Globe } from "lucide-react";
import { chooseCountry, chosenCountry, countries, useCountry } from "@/lib/country";

/** The country for prices, phone codes and ways to pay: from the phone's time zone, or the one chosen here. */
export function CountryPicker() {
  const current = useCountry();
  const list = countries();
  if (list.length < 2) return null;
  return (
    <div className="flex items-center gap-3 border-b border-shade-800 px-4 py-3">
      <Globe className="size-4 shrink-0 text-shade-400" />
      <label htmlFor="country-pick" className="text-sm text-white">Country</label>
      <select
        id="country-pick"
        value={chosenCountry()}
        onChange={(event) => chooseCountry(event.target.value)}
        className="ml-auto max-w-[60%] rounded-lg border border-shade-800 bg-shade-900 px-2 py-1.5 text-sm text-white"
      >
        <option value="">Automatic ({current.name})</option>
        {list.map((country) => (
          <option key={country.code} value={country.code}>{country.name} ({country.currency})</option>
        ))}
      </select>
    </div>
  );
}
