"use client";

// The store header's less used buttons, so the shop's name has room on a phone.
import { useState } from "react";
import { MoreVertical, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface HeaderMenuItem {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
}

export function HeaderMenu({ items }: { items: HeaderMenuItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative shrink-0">
      <Button type="button" variant="ghost" size="icon" onClick={() => setOpen((value) => !value)} aria-label="Store options" aria-expanded={open} className="size-9 rounded-full text-shade-300 hover:bg-shade-800">
        <MoreVertical className="size-5" />
      </Button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute top-10 right-0 z-30 w-48 overflow-hidden rounded-xl border border-shade-800 bg-shade-900 py-1 shadow-xl">
            {items.map(({ label, icon: Icon, onSelect }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSelect();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-shade-200 hover:bg-shade-800"
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
