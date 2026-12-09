"use client";

import { useState } from "react";
import { Smile } from "lucide-react";

const EMOJI = "😀 😁 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😎 🤔 😐 😏 🙄 😴 😷 🤒 😢 😭 😡 😱 🥳 👍 👎 👌 ✌️ 🤝 👏 🙏 💪 👀 ❤️ 💔 🔥 ✨ 🎉 🎂 🌹 ☀️ 🌙 ⭐ ✅ ❌ ❓ 💯 🛒".split(" ");

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label="Emoji" aria-expanded={open} className="flex size-9 items-center justify-center rounded-full text-shade-400 hover:text-white">
        <Smile className="size-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute bottom-11 left-0 z-30 grid w-72 grid-cols-8 gap-0.5 rounded-xl border border-shade-800 bg-shade-900 p-2 shadow-xl">
            {EMOJI.map((emoji) => (
              <button key={emoji} type="button" onClick={() => onPick(emoji)} className="rounded p-1 text-lg hover:bg-shade-800">
                {emoji}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
