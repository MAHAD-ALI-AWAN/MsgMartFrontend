"use client";

// A profile like Instagram's: reels in a grid of three. Yours, or another creator's with a Follow button.
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Clapperboard, Heart, MessageCircle, Play, Trash2, X } from "lucide-react";
import { ReportDialog } from "@/components/ReportDialog";
import { blockCreator, deleteMyReel, followCreator, loadCreator, loadMyProfile, reelUrl, type ProfileData, type ProfileReel } from "@/lib/reels";
import { cn } from "@/lib/utils";
import { Promote } from "@/components/seller/Promote";
import { Earnings } from "./Earnings";
import { Offline } from "./Offline";
import { Sheet } from "./ui";
import { BLANK_POSTER, Bone, ProfileSkeleton } from "./Skeleton";
import { Insights } from "./Insights";
import { Avatar, count, Tick } from "./ui";

/** A still from the video, with a skeleton until it arrives (so Android's play button never shows). */
function Thumb({ src }: { src: string }) {
  const [ready, setReady] = useState(false);
  return (
    <>
      {!ready && <Bone className="absolute inset-0" />}
      <video src={src} preload="metadata" muted playsInline onLoadedData={() => setReady(true)} onSeeked={() => setReady(true)} className={`pointer-events-none size-full object-cover ${ready ? "" : "opacity-0"}`} />
    </>
  );
}

type Props =
  | { creatorId?: undefined; onCreate: () => void; onDeleted: (id: number) => void }
  | { creatorId: number; onBack: () => void; onFollowed: (following: boolean) => void };

export function Profile(props: Props) {
  const { creatorId } = props;
  const [data, setData] = useState<(ProfileData & { following?: boolean; mine?: boolean; blocked?: boolean }) | null>(null);
  const [reporting, setReporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [earnings, setEarnings] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [open, setOpen] = useState<ProfileReel | null>(null);
  const [error, setError] = useState("");
  /** Shown over the opened reel, where the Delete button is. */
  const [deleteError, setDeleteError] = useState("");

  // The phone's back button first closes the reel or the earnings opened here.
  useEffect(() => {
    if (!open && !earnings) return;
    const back = (event: Event) => {
      event.preventDefault();
      setOpen(null);
      setEarnings(false);
    };
    // Capture, so this runs before the page's own back handling.
    window.addEventListener("msgmart:back", back, true);
    return () => window.removeEventListener("msgmart:back", back, true);
  }, [open, earnings]);

  const load = useCallback(
    () =>
      (creatorId ? loadCreator(creatorId) : loadMyProfile()).then(
        (found: ProfileData & { following?: boolean; mine?: boolean; blocked?: boolean }) => {
          setData(found);
          setError("");
        },
        (problem: Error) => setError(problem instanceof TypeError ? "offline" : problem.message),
      ),
    [creatorId],
  );
  useEffect(() => {
    void load();
  }, [load]);

  async function remove(reel: ProfileReel) {
    if (!window.confirm("Delete this reel?")) return;
    setDeleteError("");
    try {
      await deleteMyReel(reel.id);
      setOpen(null);
      if (props.creatorId === undefined) props.onDeleted(reel.id);
      await load();
    } catch (problem) {
      setDeleteError((problem as Error).message);
    }
  }

  async function follow() {
    if (props.creatorId === undefined || !data) return;
    setSaving(true);
    try {
      const result = await followCreator(props.creatorId, !data.following);
      setData({ ...data, ...result });
      setError("");
      props.onFollowed(result.following);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function block() {
    if (props.creatorId === undefined || !data) return;
    if (!data.blocked && !window.confirm(`Block ${data.name}? You will no longer see their reels or comments.`)) return;
    try {
      const result = await blockCreator(props.creatorId, !data.blocked);
      // The feed is loaded again, without them.
      if (result.blocked) window.location.reload();
      else setData({ ...data, blocked: false });
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  const total = (key: "likes" | "views") => data?.reels.reduce((sum, reel) => sum + reel[key], 0) ?? 0;

  return (
    <div className={cn("absolute inset-0 overflow-y-auto bg-black pt-[env(safe-area-inset-top)]", creatorId ? "z-20" : "z-10")}>
      {props.creatorId === undefined ? null : (
        <button type="button" onClick={props.onBack} aria-label="Back" className="relative z-10 mx-3 mt-3 block">
          <ArrowLeft className="size-7" />
        </button>
      )}
      {!data ? (
        error === "offline" ? (
          <Offline
            onRetry={() => {
              setError("");
              void load();
            }}
          />
        ) : error ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-rose-200">{error}</div>
        ) : (
          <ProfileSkeleton />
        )
      ) : (
        <>
          <p className="flex items-center gap-1.5 px-4 py-3 text-xl font-bold">
            <span className="truncate">{data.name}</span>
            {data.verified && <Tick className="size-5" />}
          </p>
          <div className="flex items-center gap-6 px-4 pb-4">
            <Avatar name={data.name} photo={data.avatar} size="size-20" />
            <div className="flex flex-1 justify-around text-center text-sm">
              {([["Reels", data.reels.length], ["Followers", data.followers], ["Likes", total("likes")], ...(creatorId ? [] : [["Views", total("views")] as const])] as const).map(([label, value]) => (
                <p key={label}>
                  <span className="block text-lg font-bold">{count(value)}</span>
                  {label}
                </p>
              ))}
            </div>
          </div>
          {props.creatorId === undefined ? (
            <div className="flex gap-2 px-4 pb-4">
              <button type="button" onClick={props.onCreate} className="flex-1 rounded-lg bg-neutral-800 py-2 text-sm font-semibold">
                New reel
              </button>
              <button type="button" onClick={() => setEarnings(true)} className="flex-1 rounded-lg bg-neutral-800 py-2 text-sm font-semibold">
                My earnings
              </button>
              <button type="button" onClick={() => setPromoting(true)} className="flex-1 rounded-lg bg-neutral-800 py-2 text-sm font-semibold">
                Promote
              </button>
            </div>
          ) : (
            !data.mine && (
              <div className="px-4 pb-4">
                <button type="button" onClick={() => void follow()} disabled={saving} aria-pressed={data.following} className={cn("w-full rounded-lg py-2 text-sm font-semibold disabled:opacity-60", data.following ? "bg-neutral-800" : "bg-[#0095f6]")}>
                  {data.following ? "Following" : "Follow"}
                </button>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setReporting(true)} className="flex-1 rounded-lg bg-neutral-800 py-2 text-sm font-semibold">
                    Report
                  </button>
                  <button type="button" onClick={() => void block()} className="flex-1 rounded-lg bg-neutral-800 py-2 text-sm font-semibold text-rose-400">
                    {data.blocked ? "Unblock" : "Block"}
                  </button>
                </div>
              </div>
            )
          )}
          {error && <p role="alert" className="px-4 pb-2 text-sm text-rose-300">{error}</p>}
          <div className="flex justify-center border-b border-white/15">
            <span className="border-b-2 border-white px-8 pb-2">
              <Clapperboard className="size-6" />
            </span>
          </div>
          {data.reels.length === 0 ? (
            <p className="py-16 text-center text-sm text-neutral-400">{creatorId ? "No reels." : "Your reels will show here."}</p>
          ) : (
            <ul className="grid grid-cols-3 gap-0.5">
              {data.reels.map((reel) => (
                <li key={reel.id}>
                  <button type="button" onClick={() => {
                    setDeleteError("");
                    setOpen(reel);
                  }} aria-label={reel.caption || "Open reel"} className="relative block aspect-[9/16] w-full bg-neutral-900">
                    <Thumb src={`${reelUrl(reel.video)}#t=0.5`} />
                    <span className="absolute bottom-1 left-1 flex items-center gap-1 text-xs font-semibold drop-shadow">
                      <Play className="size-3.5" /> {count(reel.views)}
                    </span>
                    {reel.status === "hidden" && <span className="absolute top-1 left-1 rounded bg-amber-500 px-1.5 text-[10px] font-semibold text-black">Hidden</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {reporting && creatorId && <ReportDialog kind="user" targetId={creatorId} onClose={() => setReporting(false)} />}

      {earnings && (
        <div className="fixed inset-0 z-50 mx-auto max-w-[480px]">
          <Earnings onClose={() => setEarnings(false)} />
        </div>
      )}

      {promoting && data && (
        <div className="fixed inset-0 z-50 mx-auto max-w-[480px]">
          <Sheet title="Promote a reel" onClose={() => setPromoting(false)} className="max-h-[85%]">
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <Promote reels={data.reels.map((reel) => ({ id: reel.id, caption: reel.caption, status: "live" })) as never} />
            </div>
          </Sheet>
        </div>
      )}

      {open && (
        <div role="dialog" aria-label="Reel" className="fixed inset-0 z-50 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex h-12 shrink-0 items-center justify-between px-3">
            <button type="button" onClick={() => setOpen(null)} aria-label="Close">
              <X className="size-7" />
            </button>
            {!creatorId && (
              <button type="button" onClick={() => void remove(open)} aria-label="Delete reel" className="text-rose-400">
                <Trash2 className="size-6" />
              </button>
            )}
          </div>
          {deleteError && <p role="alert" className="shrink-0 px-3 pb-2 text-sm text-rose-300">{deleteError}</p>}
          <video src={reelUrl(open.video)} poster={BLANK_POSTER} autoPlay loop playsInline controls className="min-h-0 flex-1 object-contain" />
          <div className="shrink-0 space-y-1 p-3 text-sm">
            <p className="flex items-center gap-4">
              <span className="flex items-center gap-1"><Heart className="size-4" /> {open.likes}</span>
              <span className="flex items-center gap-1"><MessageCircle className="size-4" /> {open.comments}</span>
              <span className="flex items-center gap-1"><Play className="size-4" /> {open.views}</span>
            </p>
            {open.caption && <p>{open.caption}</p>}
            {!creatorId && <Insights key={open.id} reelId={open.id} />}
            {open.status === "hidden" && <p className="text-amber-300">Hidden after reports. MsgMart staff will look at it.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
