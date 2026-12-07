"use client";

import { CircleDashed, MessageSquareText, Phone, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export type MainTab = "chats" | "status" | "calls" | "settings";

const TABS = [
  { id: "chats", label: "Chats", icon: MessageSquareText },
  { id: "status", label: "Status", icon: CircleDashed },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

/** Down the left on wide screens, along the bottom on phones. */
export function NavRail({ tab, onChange, badges }: {
  tab: MainTab;
  onChange: (tab: MainTab) => void;
  badges: Partial<Record<MainTab, number>>;
}) {
  return (
    <nav aria-label="Main" className="flex shrink-0 justify-around border-t border-zinc-800 bg-zinc-900 py-1 md:w-16 md:flex-col md:justify-start md:gap-2 md:border-t-0 md:border-r md:py-3">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-current={tab === id ? "page" : undefined}
          className={cn(
            "relative mx-auto flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] md:w-14",
            tab === id ? "bg-emerald-500/15 text-emerald-300" : "text-zinc-400 hover:text-zinc-200"
          )}
        >
          <Icon className="size-5" />
          {label}
          {badges[id] ? (
            <span className="absolute top-0 right-2 min-w-4 rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-zinc-950">{badges[id]}</span>
          ) : null}
        </button>
      ))}
    </nav>
  );
}
