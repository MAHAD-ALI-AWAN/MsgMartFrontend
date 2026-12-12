"use client";

// Phone is optional at signup now (see login/page.tsx); added here instead, and required
// before an order can be placed (checked by the backend when the order is sent).
import { useState } from "react";
import { Phone, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPhone } from "@/data/login";
import { useCountry } from "@/lib/country";
import { getSession, saveSession, type Session } from "@/lib/session";

export function PhoneForm({ session }: { session: Session }) {
  const country = useCountry();
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    const result = await addPhone(value.trim(), session.accessToken);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    const current = getSession();
    if (current) saveSession({ ...current, phone: result.phone ?? value.trim(), phoneSet: true });
    setNote("Saved.");
    setValue("");
  }

  if (session.phoneSet) {
    return (
      <div className="flex items-center gap-3 border-b border-shade-800 px-4 py-3 text-sm text-shade-200">
        <Phone className="size-4 text-shade-400" />
        <span>{session.phone}</span>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-2 border-b border-shade-800 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-amber-300">
        <ShieldAlert className="size-4" />
        Add your phone number
      </p>
      <p className="text-xs text-shade-500">Needed before you can place an order.</p>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
          <Input
            type="tel"
            inputMode="tel"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={country.phoneExample || country.dialCode}
            className="h-10 border-shade-800 bg-shade-950 pl-9 text-sm text-white placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
          />
        </div>
        <Button type="submit" size="sm" disabled={busy || !value.trim()} className="bg-brand-600 text-white hover:bg-brand-500">
          {busy ? "Saving..." : "Save"}
        </Button>
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
      {note && <p className="text-xs text-shade-300" role="status">{note}</p>}
    </form>
  );
}
