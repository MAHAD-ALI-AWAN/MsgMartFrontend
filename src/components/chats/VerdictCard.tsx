import { Crown, Scale, Trophy, Users, Wallet } from "lucide-react";
import type { ChatProductCard } from "@/data/chats";
import { cn } from "@/lib/utils";

interface Option {
  name: string;
  voters: string[];
  price: string;
  shared: string;
  own: string;
}

export interface ParsedVerdict {
  tie: boolean;
  headline: string;
  reason: string;
  people: number;
  options: Option[];
}

const value = (lines: string[], label: string) =>
  lines.find((line) => line.trim().startsWith(label))?.split(":").slice(1).join(":").replace("per person", "").trim() ?? "";

/** Reads the vote result text that lib/verdict.ts writes; null when it is not one. */
export function parseVerdict(text: string): ParsedVerdict | null {
  const split = text.match(/\n\n(\d+) logon ke hisaab se:\n([\s\S]*)$/);
  if (!split) return null;
  const head = text.slice(0, split.index).trim();
  const tie = head.startsWith("⚖️");
  let headline = head.replace(/^(✅|⚖️)\s*/, "");
  let reason = "";
  if (tie) {
    const pick = headline.match(/^Pasand barabar hai\. Mera mashwara: (.+?)\. ([\s\S]*)$/);
    headline = pick ? pick[1] : headline;
    reason = pick ? pick[2] : "";
  } else {
    const final = headline.match(/^Final: (.+) \((.+)\)\.?$/);
    headline = final ? final[1] : headline;
    reason = final ? final[2] : "";
  }
  const options = split[2]
    .split("\n\n")
    .map((block) => {
      const lines = block.split("\n");
      const title = lines[0].replace(/^•\s*/, "");
      const voters = title.match(/\(([^()]*)\)$/);
      return {
        name: voters ? title.slice(0, voters.index).trim() : title,
        voters: voters ? voters[1].split(",").map((name) => name.trim()) : [],
        price: value(lines, "Qeemat"),
        shared: value(lines, "Sab mil kar"),
        own: value(lines, "Har aik"),
      };
    })
    .filter((option) => option.name);
  return { tie, headline, reason, people: Number(split[1]), options };
}

/** The group's vote result: who chose what, the pick, and what each person pays. */
export function VerdictCard({ verdict, winner }: { verdict: ParsedVerdict; winner?: ChatProductCard }) {
  const best = winner?.name ?? verdict.headline;
  return (
    <section aria-label="Vote result" className="mt-1 w-full min-w-0 space-y-2.5">
      <div className={cn("rounded-xl px-3 py-2.5", verdict.tie ? "bg-amber-500/10 ring-1 ring-amber-500/30" : "bg-emerald-500/10 ring-1 ring-emerald-500/30")}>
        <p className={cn("flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase", verdict.tie ? "text-amber-300" : "text-emerald-300")}>
          {verdict.tie ? <Scale className="size-3.5" /> : <Trophy className="size-3.5" />}
          {verdict.tie ? "Pasand barabar · MsgMart ka mashwara" : "Final faisla"}
        </p>
        <p className="mt-1 text-sm leading-snug font-semibold text-white">{best}</p>
        {verdict.reason && <p className="mt-1 text-xs leading-relaxed text-shade-300">{verdict.reason}</p>}
      </div>

      <p className="flex items-center gap-1.5 px-0.5 text-[11px] text-shade-400">
        <Users className="size-3.5" /> {verdict.people} logon ke hisaab se
      </p>

      {verdict.options.map((option) => {
        const chosen = option.name === best;
        return (
          <div key={option.name} className={cn("rounded-xl border p-2.5", chosen ? "border-emerald-500/50 bg-emerald-500/5" : "border-shade-800 bg-shade-950/40")}>
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 text-xs leading-snug font-medium text-white">{option.name}</p>
              {chosen && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                  <Crown className="size-3" /> Pick
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <span className="text-sm font-bold text-white">{option.price}</span>
              {option.voters.map((name, index) => (
                <span key={`${name}-${index}`} className="rounded-full bg-brand-500/15 px-1.5 py-0.5 text-[10px] text-brand-200">
                  {name}
                </span>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <div className="rounded-lg bg-brand-500/10 px-2 py-1.5">
                <p className="flex items-center gap-1 text-[10px] text-brand-200"><Users className="size-3" /> Mil kar aik</p>
                <p className="text-xs font-semibold text-white">{option.shared}</p>
                <p className="text-[10px] text-shade-400">per person</p>
              </div>
              <div className="rounded-lg bg-shade-800/60 px-2 py-1.5">
                <p className="flex items-center gap-1 text-[10px] text-shade-300"><Wallet className="size-3" /> Har aik apna</p>
                <p className="text-xs font-semibold text-white">{option.own}</p>
                <p className="text-[10px] text-shade-400">per person</p>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
