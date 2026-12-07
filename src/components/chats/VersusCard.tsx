import { Check, Scale } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { ChatVersus } from "@/data/chats";
import { cn } from "@/lib/utils";

export function VersusCard({ versus }: { versus: ChatVersus }) {
  const { a, b, rows } = versus;
  return (
    <Card
      size="sm"
      className="w-full max-w-md min-w-0 gap-0 border border-zinc-800 bg-zinc-900/95 py-0 text-zinc-100 shadow-md ring-0 sm:max-w-xl"
    >
      <CardContent className="px-0 py-0">
        <div className="flex items-center gap-1.5 border-b border-zinc-800 px-3 py-2.5 text-sm font-semibold text-white">
          <Scale className="size-4 text-emerald-400" />
          Side by side
        </div>

        <div className="grid grid-cols-[minmax(0,5.5rem)_1fr_1fr] gap-x-2 border-b border-zinc-800 px-3 py-2 text-xs font-semibold text-white">
          <span />
          <span className="min-w-0 truncate">{a.name}</span>
          <span className="min-w-0 truncate">{b.name}</span>
        </div>

        <div className="divide-y divide-zinc-800/80">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[minmax(0,5.5rem)_1fr_1fr] items-start gap-x-2 px-3 py-1.5 text-[11px]"
            >
              <span className="text-zinc-500">{row.label}</span>
              <Cell value={row.a} better={row.better === "a"} />
              <Cell value={row.b} better={row.better === "b"} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function Cell({ value, better }: { value: string; better: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-start gap-1 break-words",
        better ? "font-semibold text-emerald-300" : "text-zinc-200"
      )}
    >
      {better && <Check className="mt-0.5 size-3 shrink-0" />}
      {value}
    </span>
  );
}
