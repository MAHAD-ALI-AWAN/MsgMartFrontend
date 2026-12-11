"use client";

// The comments under one reel, with quick emoji reactions and a box to write one.
import { useEffect, useState } from "react";
import { Flag, Trash2 } from "lucide-react";
import { ReportDialog } from "@/components/ReportDialog";
import { addComment, loadComments, removeComment, type Reel, type ReelComment } from "@/lib/reels";
import { CommentsSkeleton } from "./Skeleton";
import { Avatar, Sheet } from "./ui";

const QUICK = ["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"];

/** "5m", "3h", "2d", "6w" as Instagram writes it. */
function ago(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10_080) return `${Math.floor(minutes / 1440)}d`;
  return `${Math.floor(minutes / 10_080)}w`;
}

export function Comments({ reel, onClose, onCount }: { reel: Reel; onClose: () => void; onCount: (count: number) => void }) {
  const [items, setItems] = useState<ReelComment[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState<number | null>(null);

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
      setItems((prev) => prev?.filter((item) => item.id !== comment.id) ?? null);
      onCount(Math.max(0, reel.comments - 1));
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  async function older() {
    if (!next) return;
    const page = await loadComments(reel.id, next).catch(() => null);
    if (!page) return;
    setItems((prev) => [...(prev ?? []), ...page.comments]);
    setNext(page.next);
  }

  return (
    <Sheet title="Comments" onClose={onClose} className="h-[70%]">
      <ul className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {items === null && !error && <CommentsSkeleton />}
        {items?.length === 0 && (
          <li className="py-10 text-center">
            <p className="text-lg font-bold">No comments yet</p>
            <p className="mt-1 text-sm text-neutral-400">Start the conversation.</p>
          </li>
        )}
        {items?.map((comment) => (
          <li key={comment.id} className="flex items-start gap-3">
            <Avatar name={comment.author} photo={comment.avatar} size="size-8" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-neutral-400">
                <span className="font-semibold text-white">{comment.author}</span> {ago(comment.createdAt)}
                {comment.fromAuthor && <span className="ml-1">· {comment.fromShop ? "Shop" : "Author"}</span>}
              </span>
              <span className="mt-0.5 block text-sm break-words">{comment.text}</span>
            </span>
            {!comment.mine && (
              <button type="button" onClick={() => setReporting(comment.id)} aria-label="Report comment" className="p-1 text-neutral-500">
                <Flag className="size-4" />
              </button>
            )}
            {comment.canDelete && (
              <button type="button" onClick={() => void drop(comment)} aria-label="Delete comment" className="p-1 text-neutral-500">
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
        {next && (
          <li>
            <button type="button" onClick={() => void older()} className="text-xs font-semibold text-neutral-400">
              View more comments
            </button>
          </li>
        )}
      </ul>
      {error && <p role="alert" className="px-4 pb-1 text-xs text-rose-300">{error}</p>}
      <div className="flex justify-between border-t border-white/10 px-4 py-2">
        {QUICK.map((emoji) => (
          <button key={emoji} type="button" onClick={() => void post(emoji)} aria-label={`React ${emoji}`} className="text-2xl active:scale-90">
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
        <div className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-white/20 pr-3 pl-4">
          <input value={text} onChange={(event) => setText(event.target.value)} maxLength={300} placeholder={`Add a comment for ${reel.author}...`} className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-500 sm:text-sm" />
          {text.trim() && (
            <button type="submit" disabled={busy} className="ml-2 text-sm font-semibold text-[#0095f6] disabled:opacity-40">
              Post
            </button>
          )}
        </div>
      </form>
      {reporting !== null && <ReportDialog kind="comment" targetId={reporting} onClose={() => setReporting(null)} />}
    </Sheet>
  );
}
