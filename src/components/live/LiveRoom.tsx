"use client";

// One live video, full screen: for the person streaming and for the people watching.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Flag, Heart, Pin, Radio, Send, SwitchCamera, Volume2, X } from "lucide-react";
import type { Room } from "livekit-client";
import { ReportDialog } from "@/components/ReportDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { money, storeApi } from "@/lib/store";
import type { LiveComment, LiveJoin, LiveProduct, LiveState } from "@/lib/live";

const EVERY_MS = 3000;
const KEPT = 50;

export function LiveRoom({ id, onClose }: { id: number; onClose: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const room = useRef<Room | null>(null);
  const hearts = useRef(0);
  const last = useRef(0);
  const [join, setJoin] = useState<LiveJoin | null>(null);
  const [state, setState] = useState<LiveState | null>(null);
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("Connecting...");
  const [muted, setMuted] = useState(false);
  const [front, setFront] = useState(true);
  const [products, setProducts] = useState<LiveProduct[]>([]);
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState("");
  /** The host's camera or video never got going, so the live video was ended. */
  const [failed, setFailed] = useState(false);
  const ended = failed || (state?.ended ?? false);

  // The way in, then the video.
  useEffect(() => {
    let gone = false;
    void (async () => {
      let pass: LiveJoin;
      try {
        pass = await storeApi<LiveJoin>(`live/${id}/join`, {});
      } catch (problem) {
        if (!gone) setNotice((problem as Error).message);
        return;
      }
      if (gone) return;
      setJoin(pass);
      if (pass.host) void storeApi<LiveProduct[]>("live/products").then(setProducts, () => undefined);
      try {
        const { Room, RoomEvent, Track } = await import("livekit-client");
        const next = new Room({ adaptiveStream: true, dynacast: true });
        next.on(RoomEvent.TrackSubscribed, (track) => {
          if (video.current) track.attach(video.current);
          setNotice("");
        });
        // A phone may not play sound until the screen is tapped.
        next.on(RoomEvent.AudioPlaybackStatusChanged, () => setMuted(!next.canPlaybackAudio));
        await next.connect(pass.url, pass.token);
        if (gone) return void next.disconnect();
        room.current = next;
        if (pass.host) {
          await next.localParticipant.enableCameraAndMicrophone();
          const camera = next.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
          if (video.current) camera?.attach(video.current);
          setNotice("");
        } else if (!next.remoteParticipants.size) setNotice("Waiting for the video...");
      } catch {
        if (gone) return;
        if (!pass.host) return setNotice("The video could not connect.");
        // Followers must not be shown a live video with nothing in it.
        void room.current?.disconnect();
        setFailed(true);
        void storeApi(`live/${id}/end`, {}).catch(() => undefined);
      }
    })();
    return () => {
      gone = true;
      void room.current?.disconnect();
      room.current = null;
    };
  }, [id]);

  // The news: comments, hearts, viewers and the pinned product.
  useEffect(() => {
    // Not asking also lets the server close it, should ending it have failed.
    if (failed) return;
    let timer: ReturnType<typeof setTimeout>;
    let gone = false;
    const ask = async () => {
      try {
        const count = Math.min(20, hearts.current);
        if (count) {
          hearts.current -= count;
          // Refused once the video is over; the news below must still be asked for.
          await storeApi(`live/${id}/hearts`, { count }).catch(() => undefined);
        }
        const news = await storeApi<LiveState>(`live/${id}?after=${last.current}`);
        if (gone) return;
        setState(news);
        if (news.comments.length) {
          last.current = news.comments[news.comments.length - 1].id;
          setComments((old) => [...old, ...news.comments.filter((item) => !old.some((seen) => seen.id === item.id))].slice(-KEPT));
        }
        if (news.ended) {
          void room.current?.disconnect();
          return;
        }
      } catch {
        // A missed round is made up by the next one.
      }
      if (!gone) timer = setTimeout(ask, EVERY_MS);
    };
    void ask();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [id, failed]);

  // The screen stays on while the live video is open.
  useEffect(() => {
    const lock = navigator.wakeLock?.request("screen").catch(() => undefined);
    return () => void lock?.then((held) => held?.release()).catch(() => undefined);
  }, []);

  /** The host is asked first; everyone else just leaves. */
  function leave() {
    if (join?.host && !ended) setAsking((open) => !open);
    else onClose();
  }

  async function endLive() {
    setEnding(true);
    setEndError("");
    try {
      await storeApi(`live/${id}/end`, {});
      onClose();
    } catch {
      setEndError("It did not end, and you are still live. Check your internet and try again.");
      setEnding(false);
    }
  }

  // The phone's back button leaves the video, not the page.
  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (reporting) setReporting(false);
      else leave();
    };
    window.addEventListener("msgmart:back", back);
    return () => window.removeEventListener("msgmart:back", back);
  });

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const line = text.trim();
    if (!line) return;
    setText("");
    try {
      await storeApi(`live/${id}/comments`, { text: line });
    } catch (problem) {
      setText(line);
      window.alert((problem as Error).message);
    }
  }

  async function pin(productId: number | null) {
    setPicking(false);
    await storeApi(`live/${id}/product`, { productId }, "PUT").catch((problem: Error) => window.alert(problem.message));
  }

  async function flip() {
    const { Track } = await import("livekit-client");
    const camera = room.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
    await camera?.restartTrack({ facingMode: front ? "environment" : "user" });
    setFront(!front);
  }

  /** Opens the shop's chat, where the product can be ordered. */
  function buy(shopId: number) {
    sessionStorage.setItem("msgmart:open-thread", `shop-${shopId}`);
    router.push("/chats/");
  }

  const round = "flex size-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur";
  const product = state?.product;

  // Once it is over nothing of the live screen stays: no video, comments or buttons.
  if (ended) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-shade-950 p-6 text-white">
        <div className="w-full max-w-xs text-center" role="status">
          <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
            <Radio className="size-9" />
          </span>
          <h2 className="mt-5 text-xl font-semibold">{failed ? "Could not go live" : "Live has ended"}</h2>
          <p className="mt-1.5 text-sm text-shade-400">
            {failed
              ? "The camera or the video service could not be reached. Allow the camera and try again."
              : join?.host
                ? "Your live video has ended."
                : join?.hostName ? `Thanks for watching ${join.hostName}.` : "Thanks for watching."}
          </p>
          {state && state.hearts > 0 && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-shade-300">
              <Heart className="size-4 fill-current text-rose-400" /> {state.hearts}
            </p>
          )}
          <button type="button" onClick={onClose} className="mt-7 h-11 w-full rounded-full bg-brand-600 text-sm font-semibold hover:bg-brand-500">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black text-white">
      <div className="relative h-full w-full max-w-md overflow-hidden">
        <video ref={video} autoPlay playsInline muted={join?.host} className={`h-full w-full object-cover ${join?.host && front ? "-scale-x-100" : ""}`} />

        <div className="absolute inset-x-0 top-0 flex items-start gap-2 bg-gradient-to-b from-black/70 to-transparent p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold">LIVE</span>
              <span className="truncate">{join?.hostName}</span>
            </p>
            <p className="mt-0.5 truncate text-xs text-white/80">{join?.title}</p>
          </div>
          <span className="flex h-10 items-center gap-1 rounded-full bg-black/50 px-3 text-xs" aria-label="Watching">
            <Eye className="size-4" /> {state?.viewers ?? 0}
          </span>
          {join?.host && (
            <button type="button" onClick={() => void flip()} aria-label="Switch camera" className={round}>
              <SwitchCamera className="size-5" />
            </button>
          )}
          {join && !join.host && (
            <button type="button" onClick={() => setReporting(true)} aria-label="Report this live video" className={round}>
              <Flag className="size-5" />
            </button>
          )}
          <button type="button" onClick={leave} aria-label={join?.host ? "End live video" : "Close"} className={round}>
            <X className="size-5" />
          </button>
        </div>

        {notice && (
          <div className="absolute inset-x-6 top-1/3 rounded-2xl bg-black/70 p-4 text-center text-sm">{notice}</div>
        )}

        {muted && (
          <button type="button" onClick={() => void room.current?.startAudio()} className="absolute top-24 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black">
            <Volume2 className="size-4" /> Tap for sound
          </button>
        )}

        <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/85 to-transparent p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <ul className="flex max-h-48 flex-col-reverse gap-1 overflow-y-auto" aria-live="polite">
            {[...comments].reverse().map((comment) => (
              <li key={comment.id} className="w-fit max-w-[85%] rounded-2xl bg-black/45 px-3 py-1.5 text-sm break-words">
                <span className="mr-1.5 font-semibold text-brand-200">{comment.author}</span>
                {comment.text}
              </li>
            ))}
          </ul>

          {product && (
            <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 text-black">
              <Pin className="size-4 shrink-0 text-rose-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{product.name}</p>
                <p className="text-xs">{money(product.price)}{product.stock > 0 ? ` · ${product.stock} left` : " · Sold out"}</p>
              </div>
              {join?.host ? (
                <button type="button" onClick={() => void pin(null)} className="rounded-full border border-black/20 px-3 py-1.5 text-xs font-semibold">Unpin</button>
              ) : (
                <button type="button" disabled={product.stock <= 0} onClick={() => buy(product.shopId)} className="rounded-full bg-rose-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40">Buy</button>
              )}
            </div>
          )}

          {picking && (
            <ul className="max-h-40 overflow-y-auto rounded-2xl bg-shade-900 py-1">
              {products.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => void pin(item.id)} className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-shade-800">
                    <span className="truncate">{item.name}</span>
                    <span className="shrink-0 text-shade-400">{money(item.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={send} className="flex items-center gap-2">
            {join?.host && products.length > 0 && (
              <button type="button" onClick={() => setPicking((value) => !value)} aria-label="Pin a product" aria-expanded={picking} className={round}>
                <Pin className="size-5" />
              </button>
            )}
            <input value={text} onChange={(event) => setText(event.target.value)} maxLength={200} placeholder="Say something..." aria-label="Comment" className="h-10 min-w-0 flex-1 rounded-full border border-white/25 bg-black/40 px-4 text-sm outline-none placeholder:text-white/60" />
            <button type="submit" aria-label="Send comment" className={round}>
              <Send className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Send a heart"
              onClick={() => {
                hearts.current += 1;
                setState((old) => old && { ...old, hearts: old.hearts + 1 });
              }}
              className="flex h-10 items-center gap-1 rounded-full bg-black/50 px-3 text-sm text-rose-400 active:scale-110"
            >
              <Heart className="size-5 fill-current" /> <span className="text-white">{state?.hearts ?? 0}</span>
            </button>
          </form>
        </div>
      </div>

      {reporting && <ReportDialog kind="live" targetId={id} onClose={() => setReporting(false)} />}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent showCloseButton={false} className="gap-0 rounded-3xl border-shade-800 bg-shade-900 p-6 text-center text-shade-100 sm:max-w-xs">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
            <Radio className="size-7" />
          </span>
          <DialogTitle className="mt-4 text-lg font-semibold text-white">End your live video?</DialogTitle>
          <DialogDescription className="mt-1.5 text-shade-400">
            {state?.viewers ? `${state.viewers} watching right now. ` : ""}It will close for everyone.
          </DialogDescription>
          {endError && <p role="alert" className="mt-3 text-sm text-rose-300">{endError}</p>}
          <button type="button" disabled={ending} onClick={() => void endLive()} className="mt-6 h-11 w-full rounded-full bg-rose-600 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50">
            {ending ? "Ending..." : "End live"}
          </button>
          <button type="button" onClick={() => setAsking(false)} className="mt-2 h-11 w-full rounded-full text-sm font-semibold text-shade-300 hover:bg-shade-800">
            Keep streaming
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
