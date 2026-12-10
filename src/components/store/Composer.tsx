"use client";

// The store's message box: "/" lists shortcuts, and typing suggests products.
import { useEffect, useRef, useState } from "react";
import { Camera, LayoutGrid, Mic, MicOff, Search, SendHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsClient } from "@/lib/local-store";
import { toSearchImage } from "@/lib/photo";
import { readList } from "@/lib/ration";
import { getRecognitionCtor, transcriptOf, VOICE_LANGS, type SpeechRecognitionLike } from "@/lib/speech";
import { findProducts, money, readRequest, shortcutsFor, type Catalog, type Request, type StoreProduct } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ProductArt } from "./ProductArt";

const SUGGESTIONS = 4;

export function Composer({ catalog, cartCount, onAsk, onQuestion, onPhoto, onOpen }: {
  catalog?: Catalog;
  cartCount: number;
  onAsk: (line: string, request: Request) => void;
  /** Anything typed that is not a shortcut or a shopping list goes to the store assistant. */
  onQuestion?: (line: string) => void;
  /** A photo to look for in the store, with whatever is typed beside it. */
  onPhoto?: (image: string, line: string) => void;
  onOpen: (product: StoreProduct) => void;
}) {
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [lang, setLang] = useState<(typeof VOICE_LANGS)[number]>(VOICE_LANGS[0]);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const isClient = useIsClient();
  const canListen = isClient && Boolean(getRecognitionCtor());
  useEffect(() => () => recognition.current?.stop(), []);

  /** What is heard goes into the box, to be checked before sending. */
  function listen() {
    const Ctor = getRecognitionCtor();
    if (listening || !Ctor) return recognition.current?.stop();
    const next = new Ctor();
    next.lang = lang.code;
    next.interimResults = false;
    next.continuous = false;
    next.onresult = (event) => {
      const heard = transcriptOf(event);
      if (heard) setText((prev) => `${prev.trim()} ${heard}`.trim().slice(0, 300));
    };
    next.onerror = () => {
      setVoiceError("Couldn't hear that. Check microphone permission, or type your list.");
      setListening(false);
    };
    next.onend = () => setListening(false);
    recognition.current = next;
    setVoiceError("");
    setListening(true);
    next.start();
  }
  const shortcuts = catalog ? shortcutsFor(catalog.categories) : [];
  const line = text.trim();
  const slash = line.startsWith("/");
  const matches = slash ? shortcuts.filter((item) => item.command.startsWith(line.toLowerCase()) || item.label.toLowerCase().includes(line.slice(1).toLowerCase())) : shortcuts;
  const open = Boolean(catalog) && (menu || slash);
  // "Cart mein daal do" or a question is for the assistant, even if it names a pantry item ("daal").
  const forAssistant = Boolean(onQuestion) && /\?|\b(cart|add|daal do|dal do|daalo|dalo|batao|bataen|kya|kaun|kitn[aie]|compare|cancel|which|what|how)\b/i.test(line);
  const isList = !slash && !forAssistant && catalog ? Boolean(readList(line, catalog.products)) : false;
  const request = !slash && !isList && line.length >= 2 ? readRequest(line) : null;
  const suggestions = request?.kind === "products" && catalog ? findProducts(catalog.products, request.query).slice(0, SUGGESTIONS) : [];

  function done() {
    setText("");
    setMenu(false);
  }
  function choose(label: string, next: Request) {
    done();
    onAsk(label, next);
  }
  function send(event: React.FormEvent) {
    event.preventDefault();
    if (!line || !catalog) return;
    // A half typed command picks the first one that fits.
    const first = slash ? (matches.find((item) => item.command === line.toLowerCase()) ?? matches[0]) : undefined;
    if (first) return choose(first.label, first.request);
    if (isList) return choose(line, { kind: "list", text: line });
    if (!slash && onQuestion) {
      done();
      return onQuestion(line);
    }
    choose(line, readRequest(line));
  }

  return (
    <div className="relative shrink-0 border-t border-shade-800 bg-shade-900/95">
      {(open || suggestions.length > 0) && (
        <div className="absolute inset-x-2 bottom-full mb-2 max-h-[45dvh] overflow-y-auto rounded-2xl border border-shade-700 bg-shade-950/98 p-2 shadow-2xl [scrollbar-color:var(--color-shade-700)_transparent] [scrollbar-width:thin]">
          {open ? (
            <>
              <p className="px-2 pb-1.5 text-[10px] font-semibold tracking-wider text-shade-500 uppercase">Shortcuts · type / to filter</p>
              {matches.length ? (
                <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {matches.map((item) => (
                    <li key={item.command}>
                      <button type="button" onClick={() => choose(item.label, item.request)} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-shade-800">
                        <span aria-hidden className="text-lg">{item.emoji}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-white">{item.label}</span>
                          <span className="block truncate text-[10px] text-brand-300">{item.command}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 py-3 text-xs text-shade-500">No shortcut like that.</p>
              )}
            </>
          ) : (
            <ul>
              {suggestions.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => {
                      done();
                      onOpen(product);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-shade-800"
                  >
                    <ProductArt product={product} className="size-10 shrink-0 rounded-lg text-xl" />
                    <span className="min-w-0 flex-1 truncate text-xs text-white">{product.name}</span>
                    <span className="shrink-0 text-xs font-semibold text-brand-200">{money(product.price)}</span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => choose(line, readRequest(line))} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-xs text-brand-300 hover:bg-shade-800">
                  <Search className="size-3.5" /> See all results for “{line}”
                </button>
              </li>
            </ul>
          )}
        </div>
      )}

      {/* A mouse wheel moves the row sideways too. */}
      <div onWheel={(event) => event.currentTarget.scrollBy({ left: event.deltaY })} className="flex gap-1.5 overflow-x-auto px-3 pt-2 [scrollbar-width:none]">
        {shortcuts
          .filter((item) => item.command !== "/categories")
          .map((item) => (
            <button key={item.command} type="button" onClick={() => choose(item.label, item.request)} className={cn("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs text-shade-200 hover:border-brand-500/60", item.command === "/cart" && cartCount ? "border-brand-500/60 bg-brand-500/15" : "border-shade-700 bg-shade-950/60")}>
              <span aria-hidden>{item.emoji}</span>
              {item.label}
              {item.command === "/cart" && cartCount > 0 && <span className="rounded-full bg-brand-500 px-1.5 text-[10px] font-bold text-shade-950">{cartCount}</span>}
            </button>
          ))}
      </div>

      {voiceError && <p role="alert" className="px-4 pt-1.5 text-[11px] text-rose-400">{voiceError}</p>}
      <form onSubmit={send} className="flex items-center gap-1 p-2 sm:gap-2 sm:p-3 sm:pt-2">
        <Button type="button" variant="ghost" size="icon" aria-label="Shortcuts" aria-expanded={open} disabled={!catalog} onClick={() => (open ? done() : setMenu(true))} className="size-10 shrink-0 rounded-full border border-shade-700 text-brand-300 hover:bg-shade-800">
          {open ? <X className="size-4" /> : <LayoutGrid className="size-4" />}
        </Button>
        <Input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMenu(false);
          }}
          onKeyDown={(event) => event.key === "Escape" && done()}
          maxLength={300}
          placeholder={listening ? "Listening..." : "Search or ask"}
          aria-label="Search the store"
          className="h-10 rounded-full border-shade-700 bg-shade-950 px-3 text-sm sm:px-4 text-white placeholder:text-shade-500"
        />
        {onPhoto && (
          <>
            <input
              ref={picker}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                toSearchImage(file).then(
                  (image) => {
                    done();
                    onPhoto(image, line);
                  },
                  () => setVoiceError("That picture could not be read. Try another one.")
                );
              }}
            />
            <Button type="button" variant="ghost" size="icon" aria-label="Find a product from a photo" title="Find from a photo" disabled={!catalog} onClick={() => picker.current?.click()} className="size-10 shrink-0 rounded-full text-brand-300 hover:bg-shade-800">
              <Camera className="size-4" />
            </Button>
          </>
        )}
        {canListen && (
          <>
            <button type="button" onClick={() => setLang((prev) => VOICE_LANGS[prev === VOICE_LANGS[0] ? 1 : 0])} aria-label={`Voice language ${lang.label}, tap to change`} className="shrink-0 text-[10px] font-bold text-shade-400 hover:text-white">
              {lang.label}
            </button>
            <Button type="button" variant="ghost" size="icon" aria-label={listening ? "Stop listening" : "Speak your list"} aria-pressed={listening} onClick={listen} className={cn("size-10 shrink-0 rounded-full", listening ? "animate-pulse bg-rose-600 text-white" : "text-brand-300 hover:bg-shade-800")}>
              {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </Button>
          </>
        )}
        <Button type="submit" size="icon" aria-label="Send" disabled={!line || !catalog} className="size-10 shrink-0 rounded-full bg-brand-600 text-white hover:bg-brand-500">
          <SendHorizontal className="size-4" />
        </Button>
      </form>
    </div>
  );
}
