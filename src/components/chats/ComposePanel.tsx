"use client";

// New chat and New group, as side panels like WhatsApp's: pick a contact or a number,
// or pick members, then give the group a photo and a name.
import { useState } from "react";
import { ArrowRight, Camera, Check, Laptop, Phone, Search, UserPlus, Users, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { ChatThreadItem } from "@/data/chats";
import type { SecureStatus } from "@/hooks/use-secure-chat";
import { toAvatar } from "@/lib/avatar";
import { useCountry } from "@/lib/country";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";
import { ThreadAvatar } from "./ThreadAvatar";

export type ComposeStep = "chat" | "members" | "details";

const NAME_MAX = 60;
const row = "flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-shade-900";
const roundIcon = "flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white";

const digits = (value: string) => value.replace(/\D/g, "");

function matches(thread: ChatThreadItem, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return thread.title.toLowerCase().includes(q) || (digits(q).length > 0 && digits(thread.phone ?? "").includes(digits(q)));
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative px-3 py-2">
      <Search className="pointer-events-none absolute top-1/2 left-6 size-4 -translate-y-1/2 text-shade-500" />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus
        className="h-9 rounded-lg border-0 bg-shade-900 pl-10 text-sm text-white placeholder:text-shade-500 focus-visible:ring-1 focus-visible:ring-brand-500/50"
      />
    </div>
  );
}

function ContactRow({ thread, onClick, picked }: { thread: ChatThreadItem; onClick: () => void; picked?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={row} aria-pressed={picked}>
      <span className="relative">
        <ThreadAvatar className="size-11" initials={thread.avatarInitials} image={thread.avatar} />
        {picked !== undefined && (
          <span
            className={cn(
              "absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border-2 border-shade-950",
              picked ? "bg-brand-500 text-shade-950" : "bg-shade-700"
            )}
          >
            {picked && <Check className="size-3" strokeWidth={3} />}
          </span>
        )}
      </span>
      <span className="min-w-0 border-b border-shade-900 pb-2.5 pt-1 flex-1">
        <span className="block truncate text-sm text-white">{thread.title}</span>
        <span className="block truncate text-xs text-shade-500">{thread.phone && thread.phone !== thread.title ? thread.phone : "On MsgMart"}</span>
      </span>
    </button>
  );
}

/** Why chats cannot be started on this device yet, with New group and New chat greyed out below. */
function NotReady({ status, onLinkDevice }: { status: SecureStatus; onLinkDevice: () => void }) {
  const unlinked = status === "pending" || status === "removed";
  const note = {
    "signed-out": "Sign in to chat with people.",
    starting: "Setting up secure messaging...",
    "other-tab": "MsgMart is open in another tab.",
    error: "Secure messaging could not start. Reload to try again.",
    pending: "Your number already uses MsgMart on another device or an earlier install. To keep your messages private, this one must be linked before it can start chats or groups.",
    removed: "This device was logged out of your account. Link it again to start chats or groups.",
    ready: "",
  }[status];

  return (
    <>
      {unlinked ? (
        <div className="space-y-3 border-b border-shade-800 px-6 py-6 text-center">
          <Laptop className="mx-auto size-10 text-shade-500" />
          <p className="text-sm text-shade-300" role="status">{note}</p>
          <button type="button" onClick={onLinkDevice} className="rounded-full bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-500">
            Link this device
          </button>
          {status === "pending" && (
            <p className="text-xs text-shade-500">
              Reinstalled the app, or don&apos;t have the other device any more? Tap Link this device, then choose &quot;Use only this device&quot;. All your other devices will be logged out.
            </p>
          )}
        </div>
      ) : (
        <p className="px-6 py-6 text-center text-xs text-shade-500" role="status">{note}</p>
      )}
      {[
        { label: "New group", icon: Users },
        { label: "Chat with a number", icon: UserPlus },
      ].map(({ label, icon: Icon }) => (
        <button key={label} type="button" disabled className="flex w-full items-center gap-3 px-4 py-2.5 text-left opacity-40">
          <span className={roundIcon}><Icon className="size-5" /></span>
          <span className="text-sm text-white">{label}</span>
        </button>
      ))}
    </>
  );
}

export function ComposePanel({ step, onStep, onClose, status, contacts, onOpen, onStartChat, onCreateGroup, onLinkDevice }: {
  step: ComposeStep;
  onStep: (step: ComposeStep) => void;
  onClose: () => void;
  status: SecureStatus;
  /** People who accepted my messages. */
  contacts: ChatThreadItem[];
  onOpen: (threadId: string) => void;
  /** Resolves with an error to show, or nothing once the chat is open. */
  onStartChat: (phone: string) => Promise<string | void>;
  onCreateGroup: (name: string, memberIds: number[], avatar: string) => Promise<string | void>;
  onLinkDevice: () => void;
}) {
  const [query, setQuery] = useState("");
  const [numberOpen, setNumberOpen] = useState(false);
  const country = useCountry();
  const [phone, setPhone] = useState(country.dialCode);
  const [picked, setPicked] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const ready = status === "ready";
  const found = contacts.filter((thread) => matches(thread, query)).sort((a, b) => a.title.localeCompare(b.title));
  const typedNumber = digits(query).length >= 7 && /^[+\d\s-]+$/.test(query.trim()) ? query.trim() : "";
  /** "@name": someone to find by username. */
  const typedUsername = /^@[A-Za-z0-9._]{3,24}$/.test(query.trim()) ? query.trim().toLowerCase() : "";

  async function startChat(number: string) {
    setBusy(true);
    setError("");
    const problem = await onStartChat(number);
    setBusy(false);
    if (problem) setError(problem);
    else onClose();
  }

  async function create() {
    setBusy(true);
    setError("");
    const problem = await onCreateGroup(name.trim(), picked, avatar);
    setBusy(false);
    if (problem) setError(problem);
    else onClose();
  }

  const errorLine = error && <p className="px-4 py-2 text-xs text-rose-300" role="alert">{error}</p>;

  if (step === "chat") {
    return (
      <Panel hidden title="New chat" onBack={onClose}>
        {!ready ? (
          <NotReady status={status} onLinkDevice={onLinkDevice} />
        ) : (
          <>
            <SearchBox value={query} onChange={setQuery} placeholder="Search name, number or @username" />
            <button type="button" className={row} onClick={() => contacts.length ? onStep("members") : setError("Add someone first: a person must accept your messages before joining a group.")}>
              <span className={roundIcon}><Users className="size-5" /></span>
              <span className="text-sm text-white">New group</span>
            </button>
            <button type="button" className={row} onClick={() => setNumberOpen((open) => !open)} aria-expanded={numberOpen}>
              <span className={roundIcon}><UserPlus className="size-5" /></span>
              <span className="text-sm text-white">Chat with a number</span>
            </button>
            {numberOpen && (
              <form
                className="flex gap-2 px-4 pb-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void startChat(phone);
                }}
              >
                <Input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  autoFocus
                  aria-label="Their phone number, with country code"
                  className="h-9 border-shade-800 bg-shade-900 text-sm text-white"
                />
                <button type="submit" disabled={busy || digits(phone).length < 7} className="rounded-full bg-brand-600 px-4 text-sm text-white hover:bg-brand-500 disabled:opacity-40">
                  Chat
                </button>
              </form>
            )}
            {errorLine}
            {typedUsername && (
              <button type="button" className={row} disabled={busy} onClick={() => void startChat(typedUsername)}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-shade-800 text-brand-400"><UserPlus className="size-5" /></span>
                <span className="text-sm text-white">Chat with {typedUsername}</span>
              </button>
            )}
            {typedNumber && !found.length && (
              <button type="button" className={row} disabled={busy} onClick={() => void startChat(typedNumber)}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-shade-800 text-brand-400"><Phone className="size-5" /></span>
                <span className="text-sm text-white">Chat with {typedNumber}</span>
              </button>
            )}
            <p className="px-4 pt-4 pb-1 text-xs font-medium text-brand-400">Contacts on MsgMart</p>
            {found.length === 0 && !typedNumber && !typedUsername && (
              <p className="px-4 py-3 text-xs text-shade-500">{query ? "No contacts match. Type a full number, or @username, to chat with someone." : "People who accept your messages show here."}</p>
            )}
            {found.map((thread) => (
              <ContactRow
                key={thread.id}
                thread={thread}
                onClick={() => {
                  onOpen(thread.id);
                  onClose();
                }}
              />
            ))}
          </>
        )}
      </Panel>
    );
  }

  const chosen = contacts.filter((thread) => picked.includes(thread.peerId!));
  const toggle = (peerId: number) => setPicked((prev) => (prev.includes(peerId) ? prev.filter((id) => id !== peerId) : [...prev, peerId]));

  if (step === "members") {
    return (
      <Panel hidden title="Add group members" onBack={() => onStep("chat")}>
        <div className="relative flex min-h-full flex-col">
          {chosen.length > 0 && (
            <div className="flex gap-3 overflow-x-auto px-4 pt-3 pb-1">
              {chosen.map((thread) => (
                <button key={thread.id} type="button" onClick={() => toggle(thread.peerId!)} className="flex w-14 shrink-0 flex-col items-center gap-1" aria-label={`Remove ${thread.title}`}>
                  <span className="relative">
                    <ThreadAvatar className="size-12" initials={thread.avatarInitials} image={thread.avatar} />
                    <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border-2 border-shade-950 bg-shade-600 text-white">
                      <X className="size-3" />
                    </span>
                  </span>
                  <span className="w-full truncate text-center text-[11px] text-shade-300">{thread.title}</span>
                </button>
              ))}
            </div>
          )}
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, number or @username" />
          <div className="flex-1 pb-24">
            {found.length === 0 && <p className="px-4 py-3 text-xs text-shade-500">{contacts.length ? "No contacts match." : "Add someone first: a person must accept your messages before joining a group."}</p>}
            {found.map((thread) => (
              <ContactRow key={thread.id} thread={thread} picked={picked.includes(thread.peerId!)} onClick={() => toggle(thread.peerId!)} />
            ))}
          </div>
          {chosen.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                onStep("details");
              }}
              aria-label="Next"
              className="sticky bottom-5 ml-auto mr-5 flex size-14 items-center justify-center rounded-full bg-brand-500 text-shade-950 shadow-lg hover:bg-brand-400"
            >
              <ArrowRight className="size-6" />
            </button>
          )}
        </div>
      </Panel>
    );
  }

  return (
    <Panel hidden title="New group" onBack={() => onStep("members")}>
      <form
        className="relative flex min-h-full flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() && !busy) void create();
        }}
      >
        <div className="flex flex-col items-center gap-2 px-6 pt-8 pb-6">
          <label className="group relative cursor-pointer" title="Add group icon">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="Group icon" className="size-28 rounded-full object-cover" />
            ) : (
              <span className="flex size-28 flex-col items-center justify-center gap-1 rounded-full bg-shade-800 text-shade-400 group-hover:bg-shade-700">
                <Camera className="size-7" />
                <span className="text-[10px] uppercase tracking-wide">Add group icon</span>
              </span>
            )}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Add group icon"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) toAvatar(file).then(setAvatar).catch(() => setError("That picture could not be read."));
              }}
            />
          </label>
          {avatar && (
            <button type="button" onClick={() => setAvatar("")} className="text-xs text-shade-500 hover:text-shade-300">
              Remove icon
            </button>
          )}
        </div>
        <div className="px-6">
          <div className="flex items-end gap-2 border-b-2 border-brand-500 pb-1">
            <input
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, NAME_MAX))}
              placeholder="Group name"
              aria-label="Group name"
              autoFocus
              className="min-w-0 flex-1 bg-transparent py-1 text-base text-white outline-none placeholder:text-shade-500"
            />
            <span className="pb-1 text-xs text-shade-500">{NAME_MAX - name.length}</span>
          </div>
          <p className="mt-2 text-xs text-shade-500">Give your group a name and an optional icon.</p>
        </div>
        <p className="px-6 pt-6 pb-2 text-xs font-medium text-shade-500">Members: {chosen.length + 1}</p>
        <div className="flex flex-wrap gap-3 px-6 pb-28">
          {chosen.map((thread) => (
            <span key={thread.id} className="flex w-14 flex-col items-center gap-1">
              <ThreadAvatar className="size-12" initials={thread.avatarInitials} image={thread.avatar} />
              <span className="w-full truncate text-center text-[11px] text-shade-300">{thread.title}</span>
            </span>
          ))}
        </div>
        {errorLine}
        <button
          type="submit"
          disabled={!name.trim() || busy}
          aria-label="Create group"
          className="sticky bottom-5 mt-auto ml-auto mr-5 flex size-14 items-center justify-center rounded-full bg-brand-500 text-shade-950 shadow-lg hover:bg-brand-400 disabled:opacity-40"
        >
          <Check className="size-6" strokeWidth={3} />
        </button>
      </form>
    </Panel>
  );
}
