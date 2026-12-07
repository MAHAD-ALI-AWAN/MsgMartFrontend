"use client";

import { useState } from "react";
import { Smile } from "lucide-react";

const EMOJI = "😀 😁 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😎 🤔 😐 😏 🙄 😴 😷 🤒 😢 😭 😡 😱 🥳 👍 👎 👌 ✌️ 🤝 👏 🙏 💪 👀 ❤️ 💔 🔥 ✨ 🎉 🎂 🌹 ☀️ 🌙 ⭐ ✅ ❌ ❓ 💯 🛒".split(" ");

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label="Emoji" aria-expanded={open} className="flex size-9 items-center justify-center rounded-full text-zinc-400 hover:text-white">
        <Smile className="size-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute bottom-11 left-0 z-30 grid w-72 grid-cols-8 gap-0.5 rounded-xl border border-zinc-800 bg-zinc-900 p-2 shadow-xl">
            {EMOJI.map((emoji) => (
              <button key={emoji} type="button" onClick={() => onPick(emoji)} className="rounded p-1 text-lg hover:bg-zinc-800">
                {emoji}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
