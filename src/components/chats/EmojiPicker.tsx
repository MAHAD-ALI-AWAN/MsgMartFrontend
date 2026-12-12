"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Search, Smile, Trash2 } from "lucide-react";
import { getAccessToken } from "@/lib/session";
import { useStoredState } from "@/lib/local-store";
import { cn } from "@/lib/utils";
import { dropSticker, EMOJI_GROUPS, findGifs, gifFile, type Gif, keepSticker, MINE_STORAGE_KEY, PACKS, rememberEmoji, STICKER_EMOJI, stickerFile, stickerFromEmoji, stickerFromImage, stickerFromText } from "@/lib/stickers";

const NONE: string[] = [];

/** Emoji by group with the ones used lately, and stickers: the person's own pictures and large emoji. */
export function EmojiPicker({ onPick, onSticker }: { onPick: (emoji: string) => void; onSticker?: (file: File) => void }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"emoji" | "stickers" | "gifs">("emoji");
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [gifState, setGifState] = useState<"idle" | "loading" | "error">("idle");
  const [gifNote, setGifNote] = useState("");
  const [group, setGroup] = useState("smileys");
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [recent] = useStoredState<string[]>("msgmart:emoji-recent", NONE);
  const [mine] = useStoredState<string[]>(MINE_STORAGE_KEY, NONE);
  const picker = useRef<HTMLInputElement>(null);
  const [pack, setPack] = useState(PACKS[0].id);
  // The pack's pictures are drawn once, when its tab is first shown.
  const drawn = useMemo(() => (open && tab === "stickers" ? PACKS.find((item) => item.id === pack)!.items.map(([emoji, text]) => ({ text, url: stickerFromText(emoji, text) })) : []), [open, tab, pack]);

  // Trending when the tab opens, then the search, a moment after typing stops.
  useEffect(() => {
    if (!open || tab !== "gifs") return;
    let current = true;
    const timer = setTimeout(() => {
      setGifState("loading");
      findGifs(query.trim(), getAccessToken())
        .then((found) => current && (setGifs(found), setGifState("idle"), setGifNote(found.length ? "" : "No GIFs found.")))
        .catch((error: Error) => current && (setGifState("error"), setGifNote(error.message)));
    }, query ? 450 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [open, tab, query]);

  async function sendGif(id: string) {
    if (!onSticker) return;
    try {
      const file = await gifFile(id, getAccessToken());
      setOpen(false);
      onSticker(file);
    } catch (error) {
      setGifNote(error instanceof Error ? error.message : "That GIF could not be loaded.");
    }
  }

  const shown = group === "recent" ? recent : (EMOJI_GROUPS.find((item) => item.id === group)?.emoji ?? []);

  async function send(dataUrl: string) {
    if (!onSticker) return;
    setOpen(false);
    onSticker(await stickerFile(dataUrl));
  }

  async function add(file: File | undefined) {
    if (!file) return;
    setNote("");
    try {
      if (!keepSticker(await stickerFromImage(file))) setNote("No room to keep it. Delete an old sticker first.");
    } catch {
      setNote("That picture could not be used.");
    }
  }

  const tabButton = (id: "emoji" | "stickers" | "gifs", label: string) => (
    <button type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("flex-1 py-2 text-xs font-semibold", tab === id ? "border-b-2 border-brand-400 text-white" : "text-shade-500")}>
      {label}
    </button>
  );

  return (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label="Emoji and stickers" aria-expanded={open} className="flex size-10 items-center justify-center rounded-full text-shade-400 hover:text-white">
        <Smile className="size-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute bottom-12 left-0 z-30 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-shade-800 bg-shade-900 shadow-xl">
            {onSticker && (
              <div role="tablist" className="flex border-b border-shade-800">
                {tabButton("emoji", "Emoji")}
                {tabButton("stickers", "Stickers")}
                {tabButton("gifs", "GIF")}
              </div>
            )}
            {tab === "gifs" && onSticker ? (
              <div className="h-80 overflow-y-auto p-2">
                <label className="mb-2 flex items-center gap-2 rounded-full border border-shade-700 bg-shade-950 px-3">
                  <Search className="size-4 shrink-0 text-shade-500" />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={50} placeholder="Search GIFs" aria-label="Search GIFs" className="h-9 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-shade-500" />
                  {gifState === "loading" && <Loader2 className="size-4 shrink-0 animate-spin text-shade-500" />}
                </label>
                {gifNote && <p role={gifState === "error" ? "alert" : undefined} className={cn("px-1 py-2 text-xs", gifState === "error" ? "text-rose-400" : "text-shade-500")}>{gifNote}</p>}
                <div className="grid grid-cols-3 gap-1.5">
                  {gifs.map((gif) => (
                    <button key={gif.id} type="button" onClick={() => void sendGif(gif.id)} aria-label={`Send the GIF ${gif.title || ""}`} className="aspect-square overflow-hidden rounded-lg bg-shade-800">
                      {/* A picture from GIPHY. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={gif.preview} alt={gif.title} loading="lazy" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-center text-[10px] text-shade-600">Powered by GIPHY</p>
              </div>
            ) : tab === "emoji" || !onSticker ? (
              <>
                <div className="flex gap-0.5 overflow-x-auto border-b border-shade-800 px-1.5 py-1">
                  {[...(recent.length ? [{ id: "recent", icon: "🕘", label: "Recent" }] : []), ...EMOJI_GROUPS].map((item) => (
                    <button key={item.id} type="button" aria-label={item.label} aria-pressed={group === item.id} onClick={() => setGroup(item.id)} className={cn("shrink-0 rounded-lg px-2 py-1 text-lg", group === item.id ? "bg-shade-700" : "hover:bg-shade-800")}>
                      {item.icon}
                    </button>
                  ))}
                </div>
                <div className="grid h-56 grid-cols-8 content-start gap-0.5 overflow-y-auto p-1.5">
                  {shown.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        rememberEmoji(emoji);
                        onPick(emoji);
                      }}
                      className="rounded p-1 text-xl hover:bg-shade-800"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-80 overflow-y-auto p-2">
                <div className="mb-1 flex items-center justify-between px-1">
                  <p className="text-[11px] font-semibold tracking-wide text-shade-500 uppercase">My stickers</p>
                  {mine.length > 0 && (
                    <button type="button" onClick={() => setEditing((value) => !value)} className="text-xs text-brand-300">
                      {editing ? "Done" : "Edit"}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => picker.current?.click()} aria-label="Add a sticker from a picture" className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-shade-600 text-shade-400 hover:text-white">
                    <Plus className="size-6" />
                  </button>
                  {mine.map((url) => (
                    <div key={url} className="relative aspect-square">
                      <button type="button" onClick={() => (editing ? dropSticker(url) : void send(url))} aria-label={editing ? "Delete this sticker" : "Send this sticker"} className="size-full rounded-xl hover:bg-shade-800">
                        {/* A picture kept on this phone. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" className="size-full object-contain" />
                      </button>
                      {editing && <Trash2 className="pointer-events-none absolute top-1 right-1 size-4 rounded-full bg-rose-600 p-0.5 text-white" />}
                    </div>
                  ))}
                </div>
                <input ref={picker} type="file" accept="image/*" className="hidden" onChange={(event) => { void add(event.target.files?.[0]); event.target.value = ""; }} />
                {note && <p role="alert" className="mt-1 text-xs text-rose-400">{note}</p>}
                <div className="mt-3 flex gap-1 overflow-x-auto pb-1">
                  {PACKS.map((item) => (
                    <button key={item.id} type="button" aria-pressed={pack === item.id} onClick={() => setPack(item.id)} className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", pack === item.id ? "bg-brand-500 text-shade-950" : "bg-shade-800 text-shade-300")}>
                      {item.icon} {item.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {drawn.map(({ text, url }) => (
                    <button key={text} type="button" onClick={() => void send(url)} aria-label={`Send the sticker ${text}`} className="aspect-square rounded-xl hover:bg-shade-800">
                      {/* Drawn on this phone. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={text} className="size-full object-contain" />
                    </button>
                  ))}
                </div>
                <p className="mt-3 mb-1 px-1 text-[11px] font-semibold tracking-wide text-shade-500 uppercase">Big emoji</p>
                <div className="grid grid-cols-4 gap-2">
                  {STICKER_EMOJI.map((emoji) => (
                    <button key={emoji} type="button" onClick={() => void send(stickerFromEmoji(emoji))} aria-label={`Send ${emoji} as a sticker`} className="flex aspect-square items-center justify-center rounded-xl text-4xl hover:bg-shade-800">
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
