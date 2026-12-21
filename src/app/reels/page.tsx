"use client";

// Reels, laid out like Instagram: a full-screen feed, a "+" to post, and your own profile.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Clapperboard, Home, SquarePlus, WifiOff } from "lucide-react";
import { LiveCard } from "@/components/live/LiveCard";
import { LiveViewer } from "@/components/live/LiveViewer";
import { Comments } from "@/components/reels/Comments";
import { Create } from "@/components/reels/Create";
import { Offline } from "@/components/reels/Offline";
import { Profile } from "@/components/reels/Profile";
import { ReelView } from "@/components/reels/ReelView";
import { ReelSkeleton } from "@/components/reels/Skeleton";
import { Sheet } from "@/components/reels/ui";
import { SignInGate } from "@/components/ToolFields";
import { useOnline } from "@/hooks/use-online";
import type { LiveList, LiveStreamInfo } from "@/lib/live";
import { adShared, reelShared, deleteMyReel, followCreator, followedShops, followShop, likeReel, loadFeed, loadMyProfile, reelUrl, reportReel, type Reel } from "@/lib/reels";
import { storeApi } from "@/lib/store";
import { cn } from "@/lib/utils";

const REASONS = ["Spam or fake", "Not appropriate", "Scam or false price"];
/** One running live video is shown after this many reels. */
const LIVE_EVERY = 4;
const LIVE_REFRESH_MS = 20_000;

/** `key` is React's; `id` says which video it is. */
type Slide = { key: string; id: string } & ({ reel: Reel } | { live: LiveStreamInfo });

/** The reels with the running live videos placed between them: the first after the first reel. */
function withLive(reels: Reel[], lives: LiveStreamInfo[], complete: boolean): Slide[] {
  const waiting = [...lives];
  const slides: Slide[] = [];
  let places = 0;
  // A live card's key is its place, not its video: when one ends, React then never has to
  // move the reels around it, which would pause the one playing.
  const add = (live: LiveStreamInfo) => slides.push({ key: `live-place-${places++}`, id: `live-${live.id}`, live });
  reels.forEach((reel, index) => {
    slides.push({ key: `reel-${reel.id}`, id: `reel-${reel.id}`, reel });
    const live = index % LIVE_EVERY === 0 ? waiting.shift() : undefined;
    if (live) add(live);
  });
  // No more reels are coming, so the rest go at the end.
  if (complete) waiting.forEach(add);
  return slides;
}

function Feed() {
  const router = useRouter();
  const [reels, setReels] = useState<Reel[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  /** The slide on screen: which video, and where it was in the list. */
  const [shown, setShown] = useState({ id: "", index: 0 });
  /** The next page did not load; what is already there stays. */
  const [moreFailed, setMoreFailed] = useState(false);
  // Sound is on from the start, as on Instagram.
  const [muted, setMuted] = useState(false);
  const [myPhoto, setMyPhoto] = useState("");
  const [tab, setTab] = useState<"reels" | "profile">("reels");
  const [creating, setCreating] = useState(false);
  const [following, setFollowing] = useState<number[]>([]);
  /** Whose profile is open over the feed. */
  const [creator, setCreator] = useState<number | null>(null);
  const [more, setMore] = useState<Reel | null>(null);
  const [commenting, setCommenting] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  /** The request in flight, so the same page is not asked for twice. */
  const loading = useRef("");
  const [feed, setFeed] = useState<"all" | "following">("all");
  const wanted = useRef(feed);
  const online = useOnline();
  const [lives, setLives] = useState<LiveStreamInfo[]>([]);
  /** The live video opened from the feed. */
  const [watching, setWatching] = useState<number | null>(null);
  // Everyone's running videos, followed or not; the Following feed stays reels only.
  const slides = withLive(reels, feed === "all" ? lives : [], state === "ready" && !next);
  // Live videos starting and ending move the slides, so the one on screen is found by name.
  const found = slides.findIndex((slide) => slide.id === shown.id);
  const current = found >= 0 ? found : Math.max(0, Math.min(shown.index, slides.length - 1));
  const order = slides.map((slide) => slide.id).join();

  useEffect(() => {
    // The list is not needed while a video is open: the viewer keeps its own.
    if (watching !== null) return;
    const look = () => void storeApi<LiveList>("live").then((list) => setLives(list.streams.filter((stream) => !stream.mine)), () => undefined);
    look();
    const timer = setInterval(look, LIVE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [watching]);

  const load = useCallback(async (before?: number) => {
    const key = `${wanted.current}:${before ?? 0}`;
    if (loading.current === key) return;
    loading.current = key;
    try {
      const page = await loadFeed(before, wanted.current === "following");
      // The other tab was opened meanwhile.
      if (!key.startsWith(`${wanted.current}:`)) return;
      setReels((prev) => (before ? [...prev, ...page.reels.filter((reel) => !prev.some((item) => item.id === reel.id))] : page.reels));
      setNext(page.next);
      setState("ready");
      setMoreFailed(false);
    } catch (problem) {
      if (!key.startsWith(`${wanted.current}:`)) return;
      if (before) {
        setMoreFailed(true);
        return;
      }
      // fetch throws a TypeError when the server cannot be reached at all.
      setError(problem instanceof TypeError ? "" : (problem as Error).message);
      setState("error");
    } finally {
      if (loading.current === key) loading.current = "";
    }
  }, []);

  useEffect(() => {
    // Loads the first page; the state is set when the answer arrives.
    void load();
    followedShops().then(setFollowing, () => undefined);
    loadMyProfile().then((me) => setMyPhoto(me.avatar), () => undefined);
  }, [load]);

  /** Empties the screen and starts one of the two feeds from the top. */
  function start(which: "all" | "following") {
    wanted.current = which;
    setFeed(which);
    setTab("reels");
    setCreator(null);
    setShown({ id: "", index: 0 });
    setMoreFailed(false);
    setNext(null);
    setReels([]);
    setState("loading");
    void load();
  }

  function reload() {
    setState("loading");
    void load();
  }

  // The connection came back while the feed had not loaded.
  useEffect(() => {
    if (state !== "error") return;
    const again = () => {
      setState("loading");
      void load();
    };
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [state, load]);

  // A slide added or removed above the one being watched must not move it off the screen.
  useLayoutEffect(() => {
    const root = scroller.current;
    if (!root || found < 0 || found === shown.index) return;
    root.scrollTop = found * root.clientHeight;
    setShown({ id: shown.id, index: found });
    // Only when the list changes, never while the viewer is scrolling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  // The reel filling the screen is the one that plays. Watched again whenever the slides change.
  useEffect(() => {
    const root = scroller.current;
    if (!root || !order) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // A neighbour that only touches the edge is also "intersecting", so the share is checked.
          if (entry.intersectionRatio < 0.6) continue;
          const { slide, index } = (entry.target as HTMLElement).dataset;
          setShown({ id: slide ?? "", index: Number(index) });
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((node) => watcher.observe(node));
    return () => watcher.disconnect();
  }, [order]);

  useEffect(() => {
    if (next && current >= slides.length - 2) void load(next);
  }, [current, next, slides.length, load]);

  useEffect(() => {
    if (!moreFailed || !next) return;
    const again = () => void load(next);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [moreFailed, next, load]);

  // The phone's back button first closes what is open here.
  useEffect(() => {
    const back = (event: Event) => {
      // A live video, a new reel or an opened profile reel closes itself.
      if (event.defaultPrevented || watching !== null) return;
      if (more) setMore(null);
      else if (commenting !== null) setCommenting(null);
      else if (creator !== null) setCreator(null);
      else if (tab !== "reels") setTab("reels");
      else return;
      event.preventDefault();
    };
    window.addEventListener("msgmart:back", back);
    return () => window.removeEventListener("msgmart:back", back);
  }, [watching, more, commenting, creator, tab]);

  const patch = (id: number, change: Partial<Reel>) => setReels((prev) => prev.map((item) => (item.id === id ? { ...item, ...change } : item)));
  const drop = (id: number) => setReels((prev) => prev.filter((item) => item.id !== id));

  function say(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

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

  async function follow(shopId: number) {
    const on = !following.includes(shopId);
    const change = (value: boolean) => setFollowing((prev) => (value ? [...prev, shopId] : prev.filter((id) => id !== shopId)));
    change(on);
    try {
      await followShop(shopId, on);
    } catch (problem) {
      change(!on);
      say((problem as Error).message);
    }
  }

  /** Every reel by the same person changes together. */
  const markFollowed = (creatorId: number, followed: boolean) => setReels((prev) => prev.map((item) => (item.creatorId === creatorId ? { ...item, followed } : item)));

  async function followPerson(creatorId: number, on: boolean) {
    markFollowed(creatorId, on);
    try {
      await followCreator(creatorId, on);
    } catch (problem) {
      markFollowed(creatorId, !on);
      say((problem as Error).message);
    }
  }

  async function share(reel: Reel) {
    const url = reelUrl(reel.video);
    try {
      // The Android app has no share sheet of its own, so the link is copied there.
      if (navigator.share) await navigator.share({ title: `${reel.author} on MsgMart`, text: reel.caption, url });
      else {
        await navigator.clipboard.writeText(url);
        say("Link copied");
      }
      // A shop that paid to promote this reel pays for the share.
      if (reel.sponsored) adShared(reel.sponsored.adId);
      reelShared(reel.id);
    } catch (problem) {
      if ((problem as Error).name !== "AbortError") say("The link could not be shared.");
    }
  }

  async function report(reel: Reel, reason: string) {
    setMore(null);
    try {
      await reportReel(reel.id, reason);
      say("Thanks. We will look at it.");
    } catch (problem) {
      say((problem as Error).message);
    }
  }

  async function remove(reel: Reel) {
    setMore(null);
    if (!window.confirm("Delete this reel?")) return;
    try {
      await deleteMyReel(reel.id);
      drop(reel.id);
    } catch (problem) {
      say((problem as Error).message);
    }
  }

  /** Opens the shop's chat, where the product can be seen and ordered. */
  function openShop(shopId: number) {
    sessionStorage.setItem("msgmart:open-thread", `shop-${shopId}`);
    router.push("/chats/");
  }

  function shared() {
    setCreating(false);
    // Starts the feed afresh, so the new reel is the one on screen.
    start("all");
    say("Your reel is shared");
  }

  const commented = reels.find((item) => item.id === commenting);
  const nav = "flex flex-1 items-center justify-center py-3";

  return (
    <div className="fixed inset-0 z-40 flex justify-center bg-black text-white">
      <div className="relative flex h-full w-full max-w-[480px] flex-col overflow-hidden">
        <main className="relative min-h-0 flex-1">
          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-6">
            <div className="pointer-events-auto flex items-baseline gap-4">
              {([["all", "Reels"], ["following", "Following"]] as const).map(([which, label]) => (
                <button key={which} type="button" onClick={() => start(which)} aria-pressed={feed === which} className={cn("font-bold drop-shadow", feed === which ? "text-2xl" : "text-lg text-white/60")}>
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setCreating(true)} aria-label="Post a reel" className="pointer-events-auto">
              <Camera className="size-7" />
            </button>
          </header>

          {state === "loading" && <ReelSkeleton />}
          {state === "error" &&
            (!online || !error ? (
              <Offline onRetry={reload} />
            ) : (
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 space-y-3 text-center text-sm">
                <p className="text-rose-200">{error}</p>
                <button type="button" onClick={reload} className="rounded-lg bg-neutral-800 px-4 py-2 font-semibold">Try again</button>
              </div>
            ))}
          {!online && state === "ready" && (
            <p role="status" className="absolute inset-x-0 top-16 z-20 mx-auto flex w-fit items-center gap-2 rounded-full bg-[#262626] px-4 py-2 text-xs font-semibold">
              <WifiOff className="size-4" /> No internet connection
            </p>
          )}
          {state === "ready" && slides.length === 0 && feed === "following" && (
            <p className="absolute inset-x-10 top-1/2 -translate-y-1/2 text-center text-sm text-neutral-300">Follow creators or shops to see their reels here.</p>
          )}
          {state === "ready" && slides.length === 0 && feed === "all" && (
            <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 space-y-3 text-center">
              <p className="text-lg font-bold">No reels yet</p>
              <button type="button" onClick={() => setCreating(true)} className="rounded-lg bg-[#0095f6] px-5 py-2 text-sm font-semibold">Share the first one</button>
            </div>
          )}

          {moreFailed && next && state === "ready" && current >= slides.length - 2 && (
            <button type="button" onClick={() => void load(next)} className="absolute inset-x-0 bottom-3 z-20 mx-auto w-fit rounded-full bg-[#262626] px-4 py-2 text-xs font-semibold">
              More reels could not be loaded. Try again
            </button>
          )}

          <div ref={scroller} className="size-full snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none]">
            {slides.map((slide, index) => {
              if ("live" in slide) {
                return (
                  <div key={slide.key} data-index={index} data-slide={slide.id} className="h-full">
                    <LiveCard live={slide.live} onOpen={() => setWatching(slide.live.id)} />
                  </div>
                );
              }
              const { reel } = slide;
              return (
                <div key={slide.key} data-index={index} data-slide={slide.id} className="h-full">
                  <ReelView
                    reel={reel}
                    active={index === current && tab === "reels" && !creating && creator === null && watching === null}
                    near={Math.abs(index - current) <= 1}
                    muted={muted}
                    following={reel.shop ? following.includes(reel.shop.id) : reel.followed}
                    onToggleMute={() => setMuted((value) => !value)}
                    onSoundBlocked={() => setMuted(true)}
                    onFollow={() => {
                      if (reel.shop) void follow(reel.shop.id);
                      else if (reel.creatorId) void followPerson(reel.creatorId, !reel.followed);
                    }}
                    onOpenCreator={setCreator}
                    onLike={(on) => void like(reel, on)}
                    onComments={() => setCommenting(reel.id)}
                    onShare={() => void share(reel)}
                    onMore={() => setMore(reel)}
                    onOpenShop={openShop}
                  />
                </div>
              );
            })}
          </div>

          {tab === "profile" && <Profile onCreate={() => setCreating(true)} onDeleted={drop} />}
          {creator !== null && <Profile key={creator} creatorId={creator} onBack={() => setCreator(null)} onFollowed={(followed) => markFollowed(creator, followed)} />}
        </main>

        <nav className="flex shrink-0 border-t border-white/10 bg-black pb-[env(safe-area-inset-bottom)]">
          <Link href="/chats" aria-label="Back to chats" className={nav}>
            <Home className="size-7" />
          </Link>
          <button type="button" onClick={() => {
            setTab("reels");
            setCreator(null);
          }} aria-label="Reels" aria-current={tab === "reels"} className={nav}>
            <Clapperboard className={cn("size-7", tab === "reels" ? "stroke-[2.5]" : "text-neutral-400")} />
          </button>
          <button type="button" onClick={() => setCreating(true)} aria-label="New reel" className={nav}>
            <SquarePlus className="size-7" />
          </button>
          <button type="button" onClick={() => {
            setTab("profile");
            setCreator(null);
          }} aria-label="Your reels" aria-current={tab === "profile"} className={nav}>
            <span className={cn("size-7 overflow-hidden rounded-full bg-gradient-to-tr from-neutral-600 to-neutral-400", tab === "profile" && "ring-2 ring-white ring-offset-2 ring-offset-black")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {myPhoto && <img src={myPhoto} alt="" className="size-full object-cover" />}
            </span>
          </button>
        </nav>

        {notice && (
          <p role="status" className="absolute inset-x-4 bottom-20 z-50 rounded-lg bg-[#262626] px-3 py-3 text-center text-sm">
            {notice}
          </p>
        )}

        {commented && <Comments reel={commented} onClose={() => setCommenting(null)} onCount={(count) => patch(commented.id, { comments: count })} />}

        {more && (
          <Sheet title={more.mine ? "Your reel" : "Report"} onClose={() => setMore(null)}>
            <div className="p-3">
              {!more.mine ? (
                REASONS.map((reason) => (
                  <button key={reason} type="button" onClick={() => void report(more, reason)} className="block w-full px-2 py-3 text-left text-sm">
                    {reason}
                  </button>
                ))
              ) : more.shop ? (
                <Link href="/seller" className="block px-2 py-3 text-sm">Manage in your seller console</Link>
              ) : (
                <button type="button" onClick={() => void remove(more)} className="block w-full px-2 py-3 text-left text-sm font-semibold text-rose-400">
                  Delete
                </button>
              )}
            </div>
          </Sheet>
        )}

        {creating && <Create onClose={() => setCreating(false)} onShared={shared} />}
        {watching !== null && <LiveViewer key={watching} first={watching} onClose={() => setWatching(null)} />}
      </div>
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
