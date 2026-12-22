"use client";

// A round button at the bottom right of the chat list. It opens the MsgMart Guide in a small chat window,
// which can be made full screen. The conversation is kept while the window is closed.
import { useState } from "react";
import { Maximize2, Minimize2, Sparkles, X } from "lucide-react";
import { GuideChat } from "@/components/GuideChat";
import { cn } from "@/lib/utils";

export function GuideBubble() {
  const [open, setOpen] = useState(false);
  const [big, setBig] = useState(false);
  const [seen, setSeen] = useState(false);
  return (
    <>
      {!open && (
        <button
          type="button"
          aria-label="Open the MsgMart Guide"
          onClick={() => { setOpen(true); setSeen(true); }}
          className="absolute bottom-4 right-4 z-30 grid size-14 place-items-center rounded-full bg-brand-600 text-white shadow-lg shadow-black/40 ring-1 ring-white/10 hover:bg-brand-500 active:scale-95"
        >
          <Sparkles className="size-6" />
          {!seen && <span className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-shade-950 bg-emerald-400" />}
        </button>
      )}
      {/* Kept in the page while closed, so the talk is still there when it is opened again. */}
      <section
        role="dialog"
        aria-label="MsgMart Guide"
        aria-hidden={!open}
        className={cn(
          "z-40 flex flex-col overflow-hidden border border-shade-700 bg-shade-950 shadow-2xl shadow-black/60",
          big ? "fixed inset-0 rounded-none" : "absolute inset-x-2 bottom-3 h-[min(34rem,calc(100%-5rem))] rounded-2xl",
          !open && "hidden"
        )}
      >
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-shade-800 bg-shade-900 px-3">
          <span className="grid size-8 place-items-center rounded-full bg-brand-600/20 text-brand-300"><Sparkles className="size-4" /></span>
          <h2 className="flex-1 truncate text-sm font-semibold text-white">MsgMart Guide</h2>
          <button type="button" onClick={() => setBig(!big)} aria-label={big ? "Make smaller" : "Make bigger"} className="grid size-8 place-items-center rounded-full text-shade-300 hover:bg-shade-800">
            {big ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
          <button type="button" onClick={() => { setOpen(false); setBig(false); }} aria-label="Close the guide" className="grid size-8 place-items-center rounded-full text-shade-300 hover:bg-shade-800">
            <X className="size-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1">{seen && <GuideChat />}</div>
      </section>
    </>
  );
}
