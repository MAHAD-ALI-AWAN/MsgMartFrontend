"use client";

import { CircleDashed, LayoutGrid, MessageSquareText, Phone, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export type MainTab = "chats" | "status" | "calls" | "tools" | "settings";

const TABS = [
  { id: "chats", label: "Chats", icon: MessageSquareText },
  { id: "status", label: "Status", icon: CircleDashed },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "tools", label: "Tools", icon: LayoutGrid },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

/** Down the left on wide screens, along the bottom on phones. */
export function NavRail({ tab, onChange, badges }: {
  tab: MainTab;
  onChange: (tab: MainTab) => void;
  badges: Partial<Record<MainTab, number>>;
}) {
  return (
    <nav data-area="nav" aria-label="Main" className="flex shrink-0 justify-around border-t border-shade-800 bg-shade-900 py-1 md:w-16 md:flex-col md:justify-start md:gap-2 md:border-t-0 md:border-r md:py-3">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-current={tab === id ? "page" : undefined}
          className={cn(
            "relative mx-auto flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] md:w-14",
            tab === id ? "bg-brand-500/15 text-brand-300" : "text-shade-400 hover:text-shade-200"
          )}
        >
          <Icon className="size-5" />
          {label}
          {badges[id] ? (
            <span className="absolute top-0 right-2 min-w-4 rounded-full bg-brand-500 px-1 text-[10px] font-bold text-shade-950">{badges[id]}</span>
          ) : null}
        </button>
      ))}
    </nav>
  );
}
