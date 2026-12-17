"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Loader2 } from "lucide-react";
import { EmptyState, PageShell } from "@/components/PageShell";
import { loadNotices, readNotices, type NoticeList } from "@/lib/notices";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export default function Notifications() {
  const [list, setList] = useState<NoticeList | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Shown with the unread ones marked, then they are marked as read.
    loadNotices().then(
      (found) => {
        setList(found);
        if (found.unread) void readNotices().catch(() => undefined);
      },
      (problem: Error) => setError(problem.message),
    );
  }, []);

  return (
    <PageShell title="Notifications" subtitle="Orders, returns and requests" icon={Bell}>
      {!list && !error && <p className="flex justify-center py-10 text-shade-400"><Loader2 className="size-5 animate-spin" /></p>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {list && list.rows.length === 0 && <EmptyState icon={Bell} title="Nothing yet" text="When an order moves, a return is decided or a request is answered, you are told here." />}
      {list && list.rows.length > 0 && (
        <ul className="space-y-2">
          {list.rows.map((note) => {
            const body = (
              <>
                <div className="flex items-start gap-2">
                  {!note.readAt && <span aria-label="New" className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-400" />}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{note.title}</p>
                    <p className="text-sm text-shade-300">{note.body}</p>
                    <p className="mt-1 text-[11px] text-shade-500">{when(note.createdAt)}</p>
                  </div>
                </div>
              </>
            );
            const style = "block rounded-2xl border border-shade-800 bg-shade-900/70 p-3 hover:border-brand-500/40";
            return <li key={note.id}>{note.url ? <Link href={note.url} className={style}>{body}</Link> : <div className={style}>{body}</div>}</li>;
          })}
        </ul>
      )}
    </PageShell>
  );
}
