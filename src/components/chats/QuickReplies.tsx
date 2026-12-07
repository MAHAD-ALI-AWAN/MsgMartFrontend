"use client";

import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuickRepliesProps {
  replies: string[];
  onSelect: (text: string) => void;
}

export function QuickReplies({ replies, onSelect }: QuickRepliesProps) {
  // Starts collapsed to leave more room for the conversation.
  const [open, setOpen] = useState(false);

  if (replies.length === 0) return null;

  return (
    <div className="shrink-0 border-t border-zinc-800/70 bg-zinc-900/80 px-3 py-1.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-[10px] font-medium tracking-wide text-zinc-500 uppercase hover:text-zinc-300"
      >
        <span className="flex items-center gap-1">
          <Sparkles className="size-3 text-emerald-400" />
          Suggested
        </span>
        <ChevronDown className={cn("size-4 transition-transform", !open && "rotate-180")} />
      </button>
      <div className={cn("mt-1.5 flex-wrap gap-1.5", open ? "flex" : "hidden")}>
        {replies.slice(0, 4).map((chip) => (
          <Button
            key={chip}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelect(chip)}
            className="h-7 max-w-full rounded-full border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-300"
          >
            <span className="truncate">{chip}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
