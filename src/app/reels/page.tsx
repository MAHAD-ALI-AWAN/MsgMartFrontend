"use client";

// Short videos from shops, one at a time, swiped up like a messenger's stories.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clapperboard, Flag, Heart, Loader2, MessageCircle, Send, Store, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { SignInGate } from "@/components/ToolFields";
import { addComment, countView, likeReel, loadComments, loadFeed, reelUrl, removeComment, reportReel, type Reel, type ReelComment } from "@/lib/reels";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const REASONS = ["Spam or fake", "Not appropriate", "Scam or false price"];
const QUICK = ["❤️", "😂", "😮", "😍", "🔥", "👏"];
const money = (value: number) => `PKR ${value.toLocaleString("en-US")}`;

/** Opens the shop's chat, where the product can be seen and ordered. */
function openShop(shopId: number, go: (path: string) => void) {
  sessionStorage.setItem("msgmart:open-thread", `shop-${shopId}`);
  go("/chats/");
}

function ReelView({ reel, active, muted, onToggleMute, onReport, onLike, onComments }: { reel: Reel; active: boolean; muted: boolean; onToggleMute: () => void; onReport: () => void; onLike: (on: boolean) => void; onComments: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const counted = useRef(false);
  const [paused, setPaused] = useState(false);
  const [burst, setBurst] = useState(false);
  const lastTap = useRef(0);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (active && !paused) {
      void element.play().catch(() => undefined);
      if (!counted.current) {
        counted.current = true;
        countView(reel.id);
      }
    } else element.pause();
  }, [active, paused, reel.id]);

  return (
    <section className="relative h-[100dvh] w-full snap-start overflow-hidden bg-black">
      <video
        ref={video}
        src={reelUrl(reel.video)}
        loop
        playsInline
        muted={muted}
        preload={active ? "auto" : "metadata"}
        onClick={() => {
          // Two quick taps like it, as on Instagram; one tap pauses.
          const now = Date.now();
          if (now - lastTap.current < 300) {
            lastTap.current = 0;
            if (!reel.liked) onLike(true);
            setBurst(true);
            setTimeout(() => setBurst(false), 700);
            return;
          }
          lastTap.current = now;
          setTimeout(() => {
            if (lastTap.current === now) setPaused((value) => !value);
          }, 300);
        }}
        className="size-full object-contain"
      />
      {burst && <Heart className="pointer-events-none absolute top-1/2 left-1/2 size-28 -translate-x-1/2 -translate-y-1/2 animate-ping fill-rose-500 text-rose-500" />}
      {paused && active && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-5xl text-white/80">▶</p>}

      <div className="absolute right-3 bottom-40 flex flex-col items-center gap-3">
        <button type="button" onClick={() => onLike(!reel.liked)} aria-label={reel.liked ? "Unlike" : "Like"} aria-pressed={reel.liked} className="flex flex-col items-center gap-0.5 text-xs text-white">
          <span className="flex size-11 items-center justify-center rounded-full bg-black/50">
            <Heart className={cn("size-6", reel.liked && "fill-rose-500 text-rose-500")} />
          </span>
          {reel.likes}
        </button>
        <button type="button" onClick={onComments} aria-label="Comments" className="flex flex-col items-center gap-0.5 text-xs text-white">
          <span className="flex size-11 items-center justify-center rounded-full bg-black/50">
            <MessageCircle className="size-6" />
          </span>
          {reel.comments}
        </button>
        <button type="button" onClick={onToggleMute} aria-label={muted ? "Sound on" : "Sound off"} className="flex size-11 items-center justify-center rounded-full bg-black/50 text-white">
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>
        <button type="button" onClick={onReport} aria-label="Report this reel" className="flex size-11 items-center justify-center rounded-full bg-black/50 text-white">
          <Flag className="size-5" />
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 space-y-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => openShop(reel.shop.id, router.push)} className="flex items-center gap-2 text-left">
          <span className="flex size-9 items-center justify-center rounded-full bg-shade-800 text-lg">{reel.shop.emoji || <Store className="size-4" />}</span>
          <span className="text-sm font-semibold text-white">{reel.shop.name}</span>
        </button>
        {reel.caption && <p className="line-clamp-3 text-sm text-white/90">{reel.caption}</p>}
        {reel.product && (
          <button type="button" onClick={() => openShop(reel.shop.id, router.push)} className="flex w-full items-center gap-3 rounded-2xl bg-white/15 p-2 text-left backdrop-blur">
            {reel.product.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`${API_URL}/store/images/${reel.product.image}`} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-shade-800">🛍</span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-white">{reel.product.name}</span>
              <span className="block text-xs text-brand-300">{money(reel.product.price)}</span>
            </span>
            <span className="shrink-0 rounded-full bg-brand-500 px-3 py-1.5 text-xs font-semibold text-shade-950">View in shop</span>
          </button>
        )}
      </div>
    </section>
  );
}

/** The comments under one reel, with a box to write one and quick emoji reactions. */
function Comments({ reel, onClose, onCount }: { reel: Reel; onClose: () => void; onCount: (count: number) => void }) {
  const [items, setItems] = useState<ReelComment[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    loadComments(reel.id).then(
      (page) => {
        if (!live) return;
        setItems(page.comments);
        setNext(page.next);
      },
      (problem: Error) => live && setError(problem.message),
    );
    return () => {
      live = false;
    };
  }, [reel.id]);

  async function post(value: string) {
    const clean = value.trim();
    if (!clean || busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await addComment(reel.id, clean);
      setText("");
      onCount(saved.comments);
      const page = await loadComments(reel.id);
      setItems(page.comments);
      setNext(page.next);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function drop(comment: ReelComment) {
    try {
      await removeComment(comment.id);
      setItems((prev) => prev.filter((item) => item.id !== comment.id));
      onCount(Math.max(0, reel.comments - 1));
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  async function older() {
    if (!next) return;
    const page = await loadComments(reel.id, next).catch(() => null);
    if (!page) return;
    setItems((prev) => [...prev, ...page.comments]);
    setNext(page.next);
  }

  return (
    <div role="dialog" aria-label="Comments" className="absolute inset-x-0 bottom-0 z-30 flex max-h-[70dvh] flex-col rounded-t-3xl bg-shade-900 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-semibold">Comments · {reel.comments}</p>
        <button type="button" onClick={onClose} aria-label="Close comments">
          <X className="size-5" />
        </button>
      </div>
      <ul className="min-h-24 flex-1 space-y-3 overflow-y-auto px-4 pb-2">
        {items.length === 0 && !error && <li className="py-6 text-center text-sm text-shade-400">No comments yet. Say something first.</li>}
        {items.map((comment) => (
          <li key={comment.id} className="flex items-start gap-2 text-sm">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-shade-700 text-xs font-semibold uppercase">{comment.author.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-shade-400">
                {comment.author}
                {comment.fromShop && <span className="ml-1 rounded-full bg-brand-500/20 px-1.5 py-0.5 text-[10px] text-brand-300">Shop</span>}
              </span>
              <span className="block break-words text-white">{comment.text}</span>
            </span>
            {comment.canDelete && (
              <button type="button" onClick={() => void drop(comment)} aria-label="Delete comment" className="p-1 text-shade-500 hover:text-rose-300">
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
        {next && (
          <li>
            <button type="button" onClick={() => void older()} className="text-xs text-brand-300">
              Older comments
            </button>
          </li>
        )}
      </ul>
      {error && <p role="alert" className="px-4 pb-1 text-xs text-rose-300">{error}</p>}
      <div className="flex gap-2 px-4 pt-1 pb-2">
        {QUICK.map((emoji) => (
          <button key={emoji} type="button" onClick={() => void post(emoji)} aria-label={`React ${emoji}`} className="flex-1 rounded-xl bg-shade-800 py-1.5 text-lg">
            {emoji}
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2 px-4"
        onSubmit={(event) => {
          event.preventDefault();
          void post(text);
        }}
      >
        <input value={text} onChange={(event) => setText(event.target.value)} maxLength={300} placeholder="Add a comment..." className="h-10 min-w-0 flex-1 rounded-full bg-shade-800 px-4 text-base text-white placeholder:text-shade-500 sm:text-sm" />
        <button type="submit" disabled={!text.trim() || busy} aria-label="Send comment" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-500 text-shade-950 disabled:opacity-40">
          <Send className="size-4" />
        </button>
      </form>
    </div>
  );
}

function Feed() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(0);
  const [muted, setMuted] = useState(true);
  const [reporting, setReporting] = useState<Reel | null>(null);
  const [commenting, setCommenting] = useState<number | null>(null);
  const [thanks, setThanks] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const loading = useRef(false);

  const more = useCallback(async (before?: number) => {
    if (loading.current) return;
    loading.current = true;
    try {
      const page = await loadFeed(before);
      setReels((prev) => [...prev, ...page.reels.filter((reel) => !prev.some((item) => item.id === reel.id))]);
      setNext(page.next);
      setState("ready");
    } catch (problem) {
      setError((problem as Error).message);
      setState("error");
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    // Loads the first page; the state is set when the answer arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void more();
  }, [more]);

  // The reel filling the screen is the one that plays.
  useEffect(() => {
    const root = scroller.current;
    if (!root || reels.length === 0) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(Number((entry.target as HTMLElement).dataset.index));
      },
      { root, threshold: 0.7 },
    );
    root.querySelectorAll("[data-index]").forEach((node) => watcher.observe(node));
    return () => watcher.disconnect();
  }, [reels.length]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (next && current >= reels.length - 2) void more(next);
  }, [current, next, reels.length, more]);

  const patch = (id: number, change: Partial<Reel>) => setReels((prev) => prev.map((item) => (item.id === id ? { ...item, ...change } : item)));

  /** The heart changes at once; if the server says no, it goes back. */
  async function like(reel: Reel, on: boolean) {
    patch(reel.id, { liked: on, likes: Math.max(0, reel.likes + (on ? 1 : -1)) });
    try {
      const result = await likeReel(reel.id, on);
      patch(reel.id, { liked: result.liked, likes: result.likes });
    } catch {
      patch(reel.id, { liked: reel.liked, likes: reel.likes });
    }
  }

  async function send(reason: string) {
    const reel = reporting;
    setReporting(null);
    if (!reel) return;
    try {
      await reportReel(reel.id, reason);
      setThanks("Thanks. We will look at it.");
    } catch (problem) {
      setThanks((problem as Error).message);
    }
    setTimeout(() => setThanks(""), 3000);
  }

  return (
    <div className="fixed inset-0 z-40 bg-black text-white">
      <Link href="/chats" aria-label="Back to chats" className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 z-20 flex size-10 items-center justify-center rounded-full bg-black/50">
        <ArrowLeft className="size-5" />
      </Link>

      {state === "loading" && <Loader2 className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 animate-spin" />}
      {state === "error" && <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-rose-200">{error}</p>}
      {state === "ready" && reels.length === 0 && <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-shade-300">No reels yet. Shops will post their videos here.</p>}

      <div ref={scroller} className="size-full snap-y snap-mandatory overflow-y-scroll overscroll-contain">
        {reels.map((reel, index) => (
          <div key={reel.id} data-index={index}>
            <ReelView
              reel={reel}
              active={index === current}
              muted={muted}
              onToggleMute={() => setMuted((value) => !value)}
              onReport={() => setReporting(reel)}
              onLike={(on) => void like(reel, on)}
              onComments={() => setCommenting(reel.id)}
            />
          </div>
        ))}
      </div>

      {thanks && (
        <p role="status" className="absolute inset-x-4 top-16 z-30 mx-auto max-w-sm rounded-xl bg-shade-900 px-3 py-2 text-center text-sm">
          {thanks}
        </p>
      )}

      {commenting !== null && reels.find((item) => item.id === commenting) && (
        <Comments reel={reels.find((item) => item.id === commenting)!} onClose={() => setCommenting(null)} onCount={(count) => patch(commenting, { comments: count })} />
      )}

      {reporting && (
        <div role="dialog" aria-label="Report this reel" className="absolute inset-x-0 bottom-0 z-30 space-y-2 rounded-t-3xl bg-shade-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Why are you reporting it?</p>
            <button type="button" onClick={() => setReporting(null)} aria-label="Close">
              <X className="size-5" />
            </button>
          </div>
          {REASONS.map((reason) => (
            <button key={reason} type="button" onClick={() => void send(reason)} className={cn("block w-full rounded-xl bg-shade-800 px-3 py-3 text-left text-sm hover:bg-shade-700")}>
              {reason}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReelsPage() {
  return (
    <SignInGate icon={Clapperboard} title="Reels">
      <Feed />
    </SignInGate>
  );
}
