"use client";

// Settings › Privacy, laid out like WhatsApp's. Every choice here really applies:
// last seen and photo are enforced by the server, the rest on this device.
import { useEffect, useState } from "react";
import { Fingerprint, Ban, UserRound, ChevronRight, Clock, Eye, ImageIcon, KeyRound, LockKeyhole, ShieldCheck, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { messagesApi } from "@/lib/e2ee/api";
import { isNativeApp } from "@/lib/native-push";
import { MsgMartNativePlugin } from "@/lib/notify-key";
import { makeLock, opens } from "@/lib/e2ee/app-lock";
import { fingerprintAvailable, fingerprintSetting, setFingerprintSetting } from "@/lib/biometric";
import { TIMER_CHOICES, type Privacy, type Visibility } from "@/lib/e2ee/settings";
import { ProfilePrompt } from "@/components/ProfilePrompt";
import { getAccessToken } from "@/lib/session";
import { forgetInterests } from "@/lib/reels";
import { cn } from "@/lib/utils";
import { useMessaging } from "./MessagingProvider";

const dialogClass = "max-w-sm border-shade-800 bg-shade-950 text-shade-100";
const VISIBILITY: Record<Visibility, string> = { contacts: "My contacts", nobody: "Nobody" };

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="px-4 pt-5 pb-1.5 text-xs font-semibold tracking-wide text-brand-300 uppercase">{children}</h3>;
}

function Row({ icon: Icon, title, detail, onClick, end }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  detail?: string;
  onClick?: () => void;
  end?: React.ReactNode;
}) {
  const body = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-shade-800/80 text-shade-300">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-white">{title}</span>
        {detail && <span className="block text-xs text-shade-400">{detail}</span>}
      </span>
      {end ?? (onClick && <ChevronRight className="size-4 shrink-0 text-shade-500" />)}
    </>
  );
  const className = "flex w-full items-center gap-3 px-4 py-3 text-left";
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(className, "hover:bg-shade-900")}>{body}</button>
  ) : (
    <div className={className}>{body}</div>
  );
}

/** Android only: whether a notification shows the words of a message or just "New message". */
function PreviewSwitch() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    void MsgMartNativePlugin.getPreview().then((result) => setOn(result.enabled)).catch(() => undefined);
  }, []);
  return (
    <Row
      icon={Eye}
      title="Show message text in notifications"
      detail="When off, a notification only says that a message came, not what it says."
      end={
        <Switch
          label="Show message text in notifications"
          checked={on}
          onChange={(enabled) => {
            setOn(enabled);
            void MsgMartNativePlugin.setPreview({ enabled }).catch(() => undefined);
          }}
        />
      }
    />
  );
}

/** A small dialog of choices, one of which is picked. */
function Choose<T extends string | number>({ open, title, note, choices, value, onPick, onClose }: {
  open: boolean;
  title: string;
  note: string;
  choices: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onPick: (value: T) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="text-base text-white">{title}</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">{note}</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label={title} className="-mx-2">
          {choices.map((choice) => (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={choice.value === value}
              onClick={() => {
                onPick(choice.value);
                onClose();
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm text-shade-100 hover:bg-shade-900"
            >
              <span className={cn("flex size-5 items-center justify-center rounded-full border-2", choice.value === value ? "border-brand-400" : "border-shade-600")}>
                {choice.value === value && <span className="size-2.5 rounded-full bg-brand-400" />}
              </span>
              {choice.label}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Turning the lock on asks for a PIN twice; turning it off asks for the PIN. */
function LockDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lock, setLock } = useMessaging();
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const valid = /^\d{4,12}$/.test(pin);

  const close = () => {
    setPin("");
    setAgain("");
    setError("");
    onClose();
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (lock) {
      if (!(await opens(lock, pin))) return setError("That PIN is not right.");
      setLock(null);
    } else {
      if (pin !== again) return setError("The two PINs are not the same.");
      setLock(await makeLock(pin));
    }
    close();
  }

  const field = "h-11 border-shade-800 bg-shade-900 text-center font-mono text-lg tracking-[0.4em] text-white placeholder:tracking-normal placeholder:text-sm";
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="text-base text-white">{lock ? "Turn off app lock" : "Set a PIN"}</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">
            {lock ? "Enter your PIN to turn the lock off." : "Use 4 to 12 digits. You will need it each time MsgMart opens."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input type="password" inputMode="numeric" autoFocus value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 12))} placeholder={lock ? "PIN" : "New PIN"} aria-label={lock ? "PIN" : "New PIN"} className={field} />
          {!lock && (
            <Input type="password" inputMode="numeric" value={again} onChange={(event) => setAgain(event.target.value.replace(/\D/g, "").slice(0, 12))} placeholder="Confirm PIN" aria-label="Confirm PIN" className={field} />
          )}
          {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
          <Button type="submit" disabled={!valid || (!lock && again.length === 0)} className="w-full bg-brand-600 text-white hover:bg-brand-500">
            {lock ? "Turn off" : "Turn on"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FingerprintRow() {
  const [state, setState] = useState<{ available: boolean; on: boolean }>({ available: false, on: false });
  useEffect(() => {
    void Promise.all([fingerprintAvailable(), fingerprintSetting()]).then(([available, setting]) => setState({ available, on: setting.enabled }));
  }, []);
  if (!state.available) return null;
  return (
    <Row
      icon={Fingerprint}
      title="Unlock with fingerprint"
      detail={state.on ? "On. The phone asks for your fingerprint before MsgMart opens." : "Ask for your fingerprint before MsgMart opens."}
      end={<Switch label="Unlock with fingerprint" checked={state.on} onChange={() => { void setFingerprintSetting(!state.on); setState({ ...state, on: !state.on }); }} />}
    />
  );
}

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function PrivacySettings({ onBlocked }: { onBlocked: () => void }) {
  const { settings, setSettings, lock, secure } = useMessaging();
  const [privacy, setPrivacy] = useState<Privacy | null>(null);
  const [picking, setPicking] = useState<"lastSeen" | "photo" | "timer" | null>(null);
  const [locking, setLocking] = useState(false);
  const [blocked, setBlocked] = useState<number | null>(null);
  const [forgot, setForgot] = useState(false);
  const [about, setAbout] = useState<{ birthYear: number | null; country: string | null; city: string | null } | null>(null);
  const [editing, setEditing] = useState(false);
  const loadAbout = () => {
    const token = getAccessToken();
    if (token) fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } }).then((response) => (response.ok ? response.json() : null)).then((me: { birthYear?: number | null; country?: string | null; city?: string | null } | null) => me && setAbout({ birthYear: me.birthYear ?? null, country: me.country ?? null, city: me.city ?? null })).catch(() => undefined);
  };
  useEffect(loadAbout, []);
  const [error, setError] = useState("");
  const ready = secure.status === "ready";
  const timer = settings.defaultTimer ?? 0;

  useEffect(() => {
    if (!ready) return;
    let active = true;
    messagesApi<Privacy>("privacy").then((value) => active && setPrivacy(value)).catch(() => undefined);
    secure.blocked().then((result) => active && setBlocked(result.people.length)).catch(() => undefined);
    return () => {
      active = false;
    };
    // `secure` is a new object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  function savePrivacy(change: Partial<Privacy>) {
    if (!privacy) return;
    const next = { ...privacy, ...change };
    const before = privacy;
    setPrivacy(next);
    setError("");
    messagesApi<Privacy>("privacy", next).catch((problem: Error) => {
      setPrivacy(before);
      setError(problem.message);
    });
  }

  const visibilityChoices = (["contacts", "nobody"] as const).map((value) => ({ value, label: VISIBILITY[value] }));
  const timerLabel = TIMER_CHOICES.find((choice) => choice.seconds === timer)?.label ?? "Off";

  return (
    <div className="pb-6">
      <div className="mx-4 mt-4 flex items-start gap-3 rounded-2xl border border-brand-500/20 bg-gradient-to-br from-brand-500/15 to-transparent p-4">
        <ShieldCheck className="mt-0.5 size-6 shrink-0 text-brand-300" />
        <p className="text-xs leading-relaxed text-shade-300">
          <span className="block text-sm font-medium text-white">Your chats are private</span>
          Messages and calls with people are end-to-end encrypted. Not even MsgMart can read or listen to them.
        </p>
      </div>

      <Heading>Who can see my personal info</Heading>
      <Row
        icon={Clock}
        title="Last seen and online"
        detail={privacy ? VISIBILITY[privacy.lastSeen] : ready ? "Loading..." : "Available once messaging is ready"}
        onClick={privacy ? () => setPicking("lastSeen") : undefined}
      />
      <Row
        icon={ImageIcon}
        title="Profile photo"
        detail={privacy ? VISIBILITY[privacy.photo] : ready ? "Loading..." : "Available once messaging is ready"}
        onClick={privacy ? () => setPicking("photo") : undefined}
      />
      {error && <p className="px-4 text-xs text-rose-300" role="alert">{error}</p>}

      <Heading>Messages</Heading>
      <Row
        icon={Eye}
        title="Read receipts"
        detail="When off, nobody sees blue ticks or status views from you."
        end={<Switch label="Read receipts" checked={settings.readReceipts} onChange={(readReceipts) => setSettings((prev) => ({ ...prev, readReceipts }))} />}
      />
      {isNativeApp() && <PreviewSwitch />}
      <Row icon={Timer} title="Default message timer" detail={`New chats you start: ${timerLabel}`} onClick={() => setPicking("timer")} />

      <Heading>Security</Heading>
      <Row
        icon={lock ? LockKeyhole : KeyRound}
        title="App lock"
        detail={lock ? "On. A PIN is asked when MsgMart opens." : "Ask for a PIN when MsgMart opens."}
        end={<Switch label="App lock" checked={Boolean(lock)} onChange={() => setLocking(true)} />}
      />
      {lock && <FingerprintRow />}
      <Row
        icon={UserRound}
        title="Your age and place"
        detail={about?.birthYear ? `Born ${about.birthYear}${about.city ? `, ${about.city}` : ""}${about.country ? ` (${about.country})` : ""}. Used only to show you reels and offers that suit you.` : "Not set yet. Tap to add."}
        onClick={() => setEditing(true)}
      />
      {editing && getAccessToken() && <ProfilePrompt token={getAccessToken() as string} initial={about ?? undefined} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); loadAbout(); }} />}
      <Row
        icon={Eye}
        title="Forget what I like"
        detail={forgot ? "Done. MsgMart starts learning again from now." : "MsgMart uses what you like, share or follow in Reels to choose which promoted reels to show you. Tap to erase it."}
        onClick={() => void forgetInterests().then(() => setForgot(true), () => undefined)}
      />
      <Row icon={Ban} title="Blocked contacts" detail={blocked === null ? undefined : blocked === 0 ? "None" : String(blocked)} onClick={onBlocked} />

      <p className="px-4 pt-4 text-[11px] leading-relaxed text-shade-500">
        App lock hides your chats on this device; it does not encrypt what this browser has saved. If you turn off last seen, you
        can&apos;t see other people&apos;s either.
      </p>

      <Choose
        open={picking === "lastSeen" && Boolean(privacy)}
        title="Last seen and online"
        note="Contacts are people whose messages you accepted. If you choose Nobody, you won't see theirs either."
        choices={visibilityChoices}
        value={privacy?.lastSeen ?? "contacts"}
        onPick={(lastSeen) => savePrivacy({ lastSeen })}
        onClose={() => setPicking(null)}
      />
      <Choose
        open={picking === "photo" && Boolean(privacy)}
        title="Profile photo"
        note="Who can see your profile photo: your contacts and people in your groups, or nobody."
        choices={visibilityChoices}
        value={privacy?.photo ?? "contacts"}
        onPick={(photo) => savePrivacy({ photo })}
        onClose={() => setPicking(null)}
      />
      <Choose
        open={picking === "timer"}
        title="Default message timer"
        note="New one-to-one chats you start will have disappearing messages set to this. Chats you already have stay as they are."
        choices={TIMER_CHOICES.map((choice) => ({ value: choice.seconds, label: choice.label }))}
        value={timer}
        onPick={(defaultTimer) => setSettings((prev) => ({ ...prev, defaultTimer }))}
        onClose={() => setPicking(null)}
      />
      <LockDialog open={locking} onClose={() => setLocking(false)} />
    </div>
  );
}
