"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Inbox as InboxIcon, Loader2, Send, TriangleAlert } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { supportApi } from "@/lib/support";
import { useCall } from "./useCall";
import { cn } from "@/lib/utils";

interface InboxData { calling?: number; warningList?: Array<{ id: number; reason: string; orderId: number; at: string }>; unread: number; warnings: number; chats: Array<{ id: number; status: "open" | "closed"; orderId: number; unread: number; updatedAt: string; action: string }> }
interface ChatData { chat: { id: number; status: "open" | "closed"; orderId: number; action: string }; messages: Array<{ id: number; from: "admin" | "rider" | "ai"; by: string; text: string; createdAt: string }> }

/** The rider's inbox: one-to-one chats MsgMart support opened with them, usually about a payment help request. */
export function Inbox() {
  const [inbox, setInbox] = useState<InboxData | null>(null);
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<ChatData | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const call = useCall();

  const loadInbox = useCallback(() => supportApi<InboxData>("chat").then(setInbox, () => undefined), []);
  const loadChat = useCallback((id: number) => supportApi<ChatData>(`chat/${id}`).then(setChat, (problem: Error) => setError(problem.message)), []);
  const chatId = chat?.chat.id ?? 0;

  useEffect(() => {
    void loadInbox();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void loadInbox();
      if (chatId) void loadChat(chatId);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [loadInbox, loadChat, chatId]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [chat?.messages.length]);

  async function send() {
    if (!chat || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      setChat(await supportApi<ChatData>(`chat/${chat.chat.id}/messages`, { text: text.trim() }));
      setText("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The message was not sent. Try again.");
    }
    setBusy(false);
  }

  const unread = inbox?.unread ?? 0;
  const ringing = call.state === "idle" ? (inbox?.calling ?? 0) : 0;
  const warned = inbox?.warningList ?? [];
  return (
    <>
    {warned.length > 0 && (
      <Card tone="danger" icon={TriangleAlert} title={`${warned.length} warning${warned.length === 1 ? "" : "s"} from MsgMart`} description="Given by MsgMart support after a chat. More warnings can lead to your profile being deactivated.">
        <ul className="space-y-1.5 text-xs text-shade-100">
          {warned.map((row) => (
            <li key={row.id} className="rounded-lg bg-shade-950/60 p-2">
              {row.reason}
              <span className="mt-0.5 block text-[10px] text-shade-500">{row.orderId ? `Order #${row.orderId} · ` : ""}{new Date(row.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
            </li>
          ))}
        </ul>
      </Card>
    )}
    <Card tone="plain" icon={InboxIcon} title={unread ? `Inbox · ${unread} new` : "Inbox"} description="Chats with MsgMart admin support.">
      {ringing > 0 && (
        <div role="alert" className="mb-2 space-y-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-100">
          <p className="font-semibold">MsgMart support is calling you</p>
          <div className="flex gap-2">
            <Button type="button" className="h-10 flex-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => void call.answer(ringing)}>Answer</Button>
            <Button type="button" variant="outline" className="h-10 flex-1 rounded-full" onClick={() => void call.decline(ringing).then(loadInbox)}>Decline</Button>
          </div>
        </div>
      )}
      {call.state !== "idle" && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-100">
          <span className="flex-1 font-semibold">{call.state === "joining" ? "Connecting…" : "On a call with MsgMart support"}</span>
          <Button type="button" className="h-9 rounded-full bg-rose-600 text-white hover:bg-rose-500" onClick={call.leave}>Hang up</Button>
        </div>
      )}
      {call.error && <p role="alert" className="mb-2 text-xs text-rose-300">{call.error}</p>}
      {!open ? (
        <Button type="button" variant="outline" className="relative w-full rounded-full" onClick={() => setOpen(true)}>
          {inbox?.chats.length ? `Open inbox (${inbox.chats.length})` : "Open inbox"}
          {unread > 0 && <span className="ml-2 rounded-full bg-rose-500 px-2 text-[11px] font-semibold text-white">{unread}</span>}
        </Button>
      ) : chat ? (
        <div className="space-y-2">
          <button type="button" className="flex items-center gap-1 text-xs text-shade-300" onClick={() => { setChat(null); void loadInbox(); }}><ArrowLeft className="size-3.5" /> All chats</button>
          <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-shade-800 bg-shade-950/60 p-2">
            {chat.messages.map((row) => (
              <div key={row.id} className={cn("max-w-[85%] rounded-xl px-3 py-1.5 text-xs", row.from === "rider" ? "ml-auto bg-brand-600 text-white" : row.from === "ai" ? "bg-amber-500/15 text-amber-100" : "bg-shade-800 text-shade-100")}>
                <p className="mb-0.5 text-[10px] opacity-70">{row.from === "rider" ? "You" : row.from === "ai" ? "MsgMart AI" : "MsgMart support"} · {new Date(row.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
                {row.text}
              </div>
            ))}
            <div ref={end} />
          </div>
          {chat.chat.status === "closed" ? (
            <p className="text-xs text-shade-400">This chat is closed.{chat.chat.action === "warning" ? " A warning was recorded." : ""}</p>
          ) : (
            <div className="flex gap-2">
              <input className="h-10 flex-1 rounded-full border border-shade-700 bg-shade-900 px-4 text-sm text-white" maxLength={1000} placeholder="Write to admin support" value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void send(); }} />
              <Button type="button" className="rounded-full" disabled={busy || !text.trim()} onClick={() => void send()} aria-label="Send">{busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}</Button>
            </div>
          )}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        </div>
      ) : (
        <div className="space-y-2">
          {!inbox?.chats.length && <p className="text-xs text-shade-400">No chats yet. When MsgMart support needs to talk to you, it appears here.</p>}
          {inbox?.chats.map((row) => (
            <button key={row.id} type="button" onClick={() => void loadChat(row.id)} className="flex w-full items-center gap-2 rounded-xl border border-shade-800 bg-shade-900 px-3 py-2 text-left text-xs text-shade-100">
              <span className="flex-1">Admin support{row.orderId ? ` · order #${row.orderId}` : ""}<span className="block text-[10px] text-shade-500">{row.status === "closed" ? "Closed" : "Open"} · {new Date(row.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></span>
              {row.unread > 0 && <span className="rounded-full bg-rose-500 px-2 text-[11px] font-semibold text-white">{row.unread}</span>}
            </button>
          ))}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <button type="button" className="text-xs text-shade-400 underline" onClick={() => setOpen(false)}>Close inbox</button>
        </div>
      )}
    </Card>
    </>
  );
}
