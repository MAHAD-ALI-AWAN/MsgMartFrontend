"use client";

// One reel filling the screen: tap to mute, hold to pause, double tap to like, drag the bar to seek.
import { getCountry } from "@/lib/country";
import { useEffect, useRef, useState } from "react";
import { Heart, Loader2, MessageCircle, MoreHorizontal, Music2, RotateCw, Send, Volume2, VolumeX, WifiOff } from "lucide-react";
import { useOnline } from "@/hooks/use-online";
import { adClicked, adSeen, countView, productClicked, reelUrl, reelWatched, type Reel } from "@/lib/reels";
import { cn } from "@/lib/utils";
import { ProgressBar } from "./ProgressBar";
import { BLANK_POSTER, Bone } from "./Skeleton";
import { Avatar, count, Tick } from "./ui";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
const shadow = "drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]";

interface Props {
  reel: Reel;
  active: boolean;
  /** Only reels near the one on screen are downloaded. */
  near: boolean;
  muted: boolean;
  following: boolean;
  onToggleMute: () => void;
  /** The browser refused to play with sound before the first tap. */
  onSoundBlocked: () => void;
  onFollow: () => void;
  onLike: (on: boolean) => void;
  onComments: () => void;
  onShare: () => void;
  onMore: () => void;
  onOpenShop: (shopId: number) => void;
  onOpenCreator: (creatorId: number) => void;
}

export function ReelView({ reel, active, near, muted, following, onToggleMute, onSoundBlocked, onFollow, onLike, onComments, onShare, onMore, onOpenShop, onOpenCreator }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const counted = useRef(false);
  const [held, setHeld] = useState(false);
  const [burst, setBurst] = useState(false);
  const [flash, setFlash] = useState(false);
  const [open, setOpen] = useState(false);
  const [buffering, setBuffering] = useState(false);
  /** The first picture has arrived. */
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const online = useOnline();
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const single = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wasHeld = useRef(false);
  const wasActive = useRef(false);
  /** Seconds actually played since this reel came on screen. */
  const watched = useRef({ total: 0, last: 0 });

  // Sent when the viewer moves on: swiping away, opening a profile, or leaving Reels.
  useEffect(() => {
    if (!active || reel.mine) return;
    const time = watched.current;
    time.total = 0;
    return () => {
      const seconds = Math.min(600, Math.round(time.total));
      if (seconds > 0) reelWatched(reel.id, seconds);
    };
  }, [active, reel.id, reel.mine]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // Coming back to a reel starts it from the beginning; letting go after a hold does not.
    if (active && !wasActive.current) element.currentTime = 0;
    wasActive.current = active;
    if (active && !held) {
      element.play().catch((problem: Error) => {
        if (problem.name !== "NotAllowedError" || element.muted) return;
        element.muted = true;
        onSoundBlocked();
        void element.play().catch(() => undefined);
      });
      if (!counted.current) {
        counted.current = true;
        countView(reel.id);
        if (reel.sponsored) adSeen(reel.sponsored.adId);
      }
    } else element.pause();
    // Rewound as soon as it is swiped away, so it never shows its old place on the way back.
    if (!active) element.currentTime = 0;
    // onSoundBlocked is a new function on every render; it must not restart the video.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, held, near, reel.id]);

  const retry = () => {
    const element = video.current;
    if (!element) return;
    setFailed(false);
    element.load();
    if (active) void element.play().catch(() => undefined);
  };

  // The connection came back: a video that did not load tries again by itself.
  useEffect(() => {
    const again = () => {
      const element = video.current;
      if (!element?.error) return;
      setFailed(false);
      element.load();
      if (wasActive.current) void element.play().catch(() => undefined);
    };
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(press.current);
      clearTimeout(single.current);
    },
    [],
  );

  function release() {
    clearTimeout(press.current);
    setHeld(false);
  }

  function tap() {
    if (wasHeld.current) return;
    if (single.current) {
      clearTimeout(single.current);
      single.current = undefined;
      if (!reel.liked) onLike(true);
      setBurst(true);
      setTimeout(() => setBurst(false), 800);
      return;
    }
    single.current = setTimeout(() => {
      single.current = undefined;
      onToggleMute();
      setFlash(true);
      setTimeout(() => setFlash(false), 700);
    }, 260);
  }

  /** A promoted reel's own website: the shop pays for the open, then the page opens outside the app's own screen. */
  const learnMore = () => {
    if (!reel.sponsored?.link) return;
    adClicked(reel.sponsored.adId);
    window.open(reel.sponsored.link, "_blank", "noopener,noreferrer");
  };

  const profile = () => {
    if (reel.sponsored) adClicked(reel.sponsored.adId);
    if (reel.shop) onOpenShop(reel.shop.id);
    else if (reel.creatorId) onOpenCreator(reel.creatorId);
  };

  /** The creator is recorded first, so a purchase counts for them. */
  async function openProduct() {
    if (!reel.product) return;
    if (reel.sponsored) adClicked(reel.sponsored.adId);
    if (!reel.shop) await productClicked(reel.id);
    onOpenShop(reel.product.shopId);
  }

  return (
    <section className="relative h-full w-full snap-start snap-always overflow-hidden bg-black select-none">
      <video
        ref={video}
        src={near ? reelUrl(reel.video) : undefined}
        loop
        playsInline
        muted={muted}
        preload="auto"
        poster={BLANK_POSTER}
        onLoadedData={() => {
          setLoaded(true);
          setFailed(false);
        }}
        // The video was let go (scrolled far away) or is being fetched again.
        onEmptied={() => setLoaded(false)}
        onTimeUpdate={(event) => {
          // Only normal playback counts, not a jump from seeking or looping.
          const now = event.currentTarget.currentTime;
          const step = now - watched.current.last;
          if (step > 0 && step < 1) watched.current.total += step;
          watched.current.last = now;
        }}
        onError={() => near && setFailed(true)}
        onClick={tap}
        onPointerDown={() => {
          wasHeld.current = false;
          press.current = setTimeout(() => {
            wasHeld.current = true;
            setHeld(true);
          }, 350);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        onContextMenu={(event) => event.preventDefault()}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        className="size-full object-cover"
      />

      {/* The name and buttons are already known, so only the picture's place shines. */}
      {!loaded && !failed && online && (
        <div role="status" aria-label="Loading reel" className="pointer-events-none absolute inset-0">
          <Bone className="size-full bg-neutral-900" />
        </div>
      )}
      {(failed || (!loaded && !online)) && (
        <div role="alert" className="absolute top-1/2 left-1/2 z-[5] flex w-64 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 text-center">
          <WifiOff className="size-10" />
          <p className="text-sm font-semibold">{online ? "This video could not be loaded" : "No internet connection"}</p>
          <button type="button" onClick={retry} className="flex items-center gap-2 rounded-lg bg-neutral-800 px-4 py-2 text-sm font-semibold">
            <RotateCw className="size-4" /> Try again
          </button>
        </div>
      )}
      {buffering && loaded && active && <Loader2 className="pointer-events-none absolute top-1/2 left-1/2 -mt-5 -ml-5 size-10 animate-spin text-white/80" />}
      {burst && <Heart className="pointer-events-none absolute top-1/2 left-1/2 size-28 -translate-x-1/2 -translate-y-1/2 animate-[reel-heart_0.8s_ease-out_forwards] fill-white text-white drop-shadow-lg" />}
      {flash && (
        <span className="pointer-events-none absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55">
          {muted ? <VolumeX className="size-7" /> : <Volume2 className="size-7" />}
        </span>
      )}

      <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/75 to-transparent transition-opacity", held && "opacity-0")} />

      <div className={cn("absolute right-2 bottom-6 flex w-12 flex-col items-center gap-5 text-[12px] font-medium transition-opacity", held && "pointer-events-none opacity-0", shadow)}>
        <button type="button" onClick={() => onLike(!reel.liked)} aria-label={reel.liked ? "Unlike" : "Like"} aria-pressed={reel.liked} className="flex flex-col items-center gap-1 active:scale-90">
          <Heart className={cn("size-8", reel.liked && "fill-[#ff3040] text-[#ff3040]")} />
          {count(reel.likes)}
        </button>
        <button type="button" onClick={onComments} aria-label="Comments" className="flex flex-col items-center gap-1 active:scale-90">
          <MessageCircle className="size-8 -scale-x-100" />
          {count(reel.comments)}
        </button>
        <button type="button" onClick={onShare} aria-label="Share" className="active:scale-90">
          <Send className="size-7" />
        </button>
        <button type="button" onClick={onMore} aria-label="More" className="active:scale-90">
          <MoreHorizontal className="size-7" />
        </button>
        {reel.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={reel.avatar} alt="" className="size-7 rounded-lg border-2 border-white object-cover" />
        ) : (
          <span className="flex size-7 items-center justify-center rounded-lg border-2 border-white bg-gradient-to-tr from-neutral-900 to-neutral-600 text-[11px] uppercase">{reel.shop?.emoji || reel.author.slice(0, 1)}</span>
        )}
      </div>

      <div className={cn("absolute right-16 bottom-6 left-3 space-y-2.5 transition-opacity", held && "pointer-events-none opacity-0", shadow)}>
        {reel.product && (
          <button type="button" onClick={() => void openProduct()} className="flex max-w-full items-center gap-2 rounded-lg bg-black/50 p-1.5 pr-3 text-left backdrop-blur">
            {reel.product.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`${API_URL}/store/images/${reel.product.image}`} alt="" className="size-9 shrink-0 rounded-md object-cover" />
            ) : (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-neutral-800">🛍</span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold">{reel.product.name}</span>
              <span className="block text-[11px] text-white/80">{money(reel.product.price)} · View in shop</span>
            </span>
          </button>
        )}
        <div className="flex items-center gap-2">
          <button type="button" onClick={profile} className="flex min-w-0 items-center gap-2">
            <Avatar name={reel.author} photo={reel.avatar} emoji={reel.shop?.emoji} />
            <span className="truncate text-sm font-semibold">{reel.author}</span>
            {reel.verified && <Tick />}
          </button>
          {reel.sponsored && <span className="shrink-0 rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-semibold">Sponsored</span>}
          {reel.sponsored?.link && (
            <button type="button" onClick={learnMore} className="shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-black">
              Learn more
            </button>
          )}
          {(reel.shop || reel.creatorId) && !reel.mine && (
            <button type="button" onClick={onFollow} className="shrink-0 rounded-lg border border-white/70 px-3 py-1 text-xs font-semibold">
              {following ? "Following" : "Follow"}
            </button>
          )}
        </div>
        {reel.caption && (
          <button type="button" onClick={() => setOpen((value) => !value)} className={cn("block w-full text-left text-sm", open ? "max-h-40 overflow-y-auto" : "truncate")}>
            {reel.caption}
          </button>
        )}
        <p className="flex items-center gap-1.5 text-xs">
          <Music2 className="size-3 shrink-0" />
          <span className="truncate">Original audio · {reel.author}</span>
        </p>
      </div>

      <ProgressBar videoRef={video} active={active} />
    </section>
  );
}
