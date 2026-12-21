"use client";

// Asked once after signing in: the year of birth and where the person lives, so promotions reach the ages and places their shops chose.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { countries, getCountry } from "@/lib/country";
import { field, primary } from "@/components/ToolFields";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const THIS_YEAR = new Date().getFullYear();

export function ProfilePrompt({ token, onDone, initial, onCancel }: { token: string; onDone: () => void; initial?: { birthYear: number | null; country: string | null; city: string | null }; onCancel?: () => void }) {
  const [year, setYear] = useState(initial?.birthYear ? String(initial.birthYear) : "");
  const [country, setCountry] = useState(initial?.country ?? getCountry().code);
  const [city, setCity] = useState(initial?.city ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${API_URL}/auth/profile`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ birthYear: Number(year), country, city: city.trim() }) });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
        throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "Could not save. Try again.");
      }
      onDone();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="About you" className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-3 sm:items-center">
      <form onSubmit={(event) => void save(event)} className="w-full max-w-sm space-y-3 rounded-3xl border border-shade-800 bg-shade-950 p-5">
        <h2 className="text-lg font-semibold text-white">A little about you</h2>
        <p className="text-xs text-shade-300">So MsgMart can show you reels and offers that suit you. Only your age and place are used, never shown to others.</p>
        <label className="block space-y-1 text-xs text-shade-300">
          Year you were born
          <input type="number" inputMode="numeric" required min={THIS_YEAR - 100} max={THIS_YEAR - 13} placeholder="e.g. 2001" value={year} onChange={(event) => setYear(event.target.value)} className={field} />
        </label>
        <label className="block space-y-1 text-xs text-shade-300">
          Country
          <select value={country} onChange={(event) => setCountry(event.target.value)} className={field} required>
            {countries().map((item) => (
              <option key={item.code} value={item.code}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-xs text-shade-300">
          City
          <input type="text" required maxLength={60} placeholder="e.g. Lahore" value={city} onChange={(event) => setCity(event.target.value)} className={field} />
        </label>
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        <Button type="submit" disabled={busy} className={primary}>{busy ? "Saving..." : onCancel ? "Save" : "Continue"}</Button>
        {onCancel && <button type="button" className="w-full text-xs text-shade-400" onClick={onCancel}>Cancel</button>}
      </form>
    </div>
  );
}
