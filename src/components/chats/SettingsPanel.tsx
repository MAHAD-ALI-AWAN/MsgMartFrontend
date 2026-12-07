"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Ban, Bell, Bookmark, CloudUpload, Laptop, LogOut, ShieldCheck, Star } from "lucide-react";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import { ProfileForm } from "@/components/messaging/ProfileForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { linkCode } from "@/hooks/use-secure-chat";
import { preview } from "@/lib/e2ee/apply";
import { makeLock } from "@/lib/e2ee/app-lock";
import { stopPush } from "@/lib/push";
import { clearSession, useSession } from "@/lib/session";
import { Panel } from "./Panel";

type Section = "devices" | "starred" | "blocked" | "privacy";

const row = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-zinc-200 hover:bg-zinc-900";
const note = "px-4 py-6 text-center text-xs text-zinc-500";

function Devices() {
  const { devices, refreshDevices, secure } = useMessaging();
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const current = secure.deviceId();

  useEffect(() => {
    void refreshDevices().catch(() => undefined);
    // Asked once when opened; the list also refreshes by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void Promise.all(
      devices.map(async (device) => [device.deviceId, await linkCode(device.deviceKeys.keys?.[`curve25519:${device.deviceId}`] ?? "")] as const)
    ).then((entries) => setCodes(Object.fromEntries(entries)));
  }, [devices]);

  const run = (task: () => Promise<unknown>) => {
    setError("");
    task()
      .then(refreshDevices)
      .catch((problem: Error) => setError(problem.message));
  };

  return (
    <>
      <p className="px-4 py-3 text-xs text-zinc-400">
        To add a device, sign in there with your number. It shows a code; approve it here only if the codes match. A new device
        gets messages from then on; use Chat backup to bring older ones.
      </p>
      {devices.map((device) => (
        <div key={device.deviceId} className="flex items-center justify-between gap-2 border-t border-zinc-900 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm text-white">
              {device.label || "Device"}
              {device.deviceId === current && <span className="ml-2 text-xs text-emerald-400">This device</span>}
            </p>
            <p className="text-xs text-zinc-500">
              {device.approved ? "Linked" : "Waiting to be linked"} · code <span className="font-mono">{codes[device.deviceId]}</span>
            </p>
          </div>
          {device.deviceId !== current && (
            <div className="flex shrink-0 gap-1">
              {!device.approved && (
                <Button type="button" size="xs" onClick={() => run(() => secure.approveDevice(device))} className="bg-emerald-600 text-white">
                  Approve
                </Button>
              )}
              <Button type="button" size="xs" variant="ghost" onClick={() => run(() => secure.removeDevice(device.deviceId))} className="text-rose-300">
                Remove
              </Button>
            </div>
          )}
        </div>
      ))}
      {error && <p className="px-4 text-xs text-rose-300" role="alert">{error}</p>}
    </>
  );
}

function Starred({ onOpen }: { onOpen: (threadId: string) => void }) {
  const { threads } = useMessaging();
  const starred = threads.flatMap((thread) => thread.messages.filter((m) => m.starred && !m.deleted).map((message) => ({ thread, message })));
  if (starred.length === 0) return <p className={note}>Star a message from its menu to keep it here.</p>;
  return starred.map(({ thread, message }) => (
    <button key={`${thread.id}-${message.id}`} type="button" onClick={() => onOpen(thread.id)} className="block w-full border-b border-zinc-900 px-4 py-3 text-left hover:bg-zinc-900">
      <span className="block text-xs text-emerald-300">
        {message.sender === "buyer" ? "You" : thread.title} · {message.timestamp}
      </span>
      <span className="block truncate text-sm text-zinc-200">{preview(message)}</span>
    </button>
  ));
}

function Blocked() {
  const { secure } = useMessaging();
  const [people, setPeople] = useState<Array<{ userId: number; phone: string }> | null>(null);
  const [version, setVersion] = useState(0);
  const ready = secure.status === "ready";

  useEffect(() => {
    if (!ready) return;
    let active = true;
    secure
      .blocked()
      .then((result) => active && setPeople(result.people))
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // `secure` is a new object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, version]);

  if (!people?.length) return <p className={note}>{people ? "Nobody is blocked." : "Loading..."}</p>;
  return people.map((person) => (
    <div key={person.userId} className="flex items-center justify-between gap-2 px-4 py-3">
      <span className="text-sm text-white">{person.phone}</span>
      <Button type="button" size="xs" variant="ghost" className="text-emerald-300" onClick={() => void secure.decide(person.userId, "unblock").then(() => setVersion((v) => v + 1))}>
        Unblock
      </Button>
    </div>
  ));
}

function Privacy() {
  const { settings, setSettings, lock, setLock } = useMessaging();
  const [pin, setPin] = useState("");

  return (
    <div className="space-y-5 px-4 py-4 text-sm text-zinc-200">
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={settings.readReceipts} onChange={(event) => setSettings((prev) => ({ ...prev, readReceipts: event.target.checked }))} className="mt-0.5 size-4 accent-emerald-500" />
        <span>
          Read receipts
          <span className="block text-xs text-zinc-500">When off, nobody sees blue ticks or status views from you.</span>
        </span>
      </label>
      <div className="space-y-2">
        <p>App lock</p>
        <p className="text-xs text-zinc-500">Asks for a PIN when MsgMart opens. It hides your chats; it does not encrypt what is saved in this browser.</p>
        {lock ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setLock(null)} className="border-zinc-700 bg-zinc-900 text-zinc-200">
            Turn off app lock
          </Button>
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void makeLock(pin).then((made) => {
                setLock(made);
                setPin("");
              });
            }}
          >
            <Input type="password" inputMode="numeric" value={pin} onChange={(event) => setPin(event.target.value)} placeholder="New PIN (4+ digits)" aria-label="New PIN" className="h-8 border-zinc-800 bg-zinc-900 text-white" />
            <Button type="submit" size="sm" disabled={!/^\d{4,12}$/.test(pin)} className="bg-emerald-600 text-white">
              Turn on
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export function SettingsPanel({ onOpen }: { onOpen: (threadId: string) => void }) {
  const [section, setSection] = useState<Section | null>(null);
  const { devices } = useMessaging();
  const session = useSession();
  const waiting = devices.filter((device) => !device.approved).length;

  if (section) {
    const title = { devices: "Linked devices", starred: "Starred messages", blocked: "Blocked contacts", privacy: "Privacy" }[section];
    return (
      <Panel title={title} onBack={() => setSection(null)}>
        {section === "devices" && <Devices />}
        {section === "starred" && <Starred onOpen={onOpen} />}
        {section === "blocked" && <Blocked />}
        {section === "privacy" && <Privacy />}
      </Panel>
    );
  }

  const sections = [
    { id: "devices", label: "Linked devices", icon: Laptop },
    { id: "starred", label: "Starred messages", icon: Star },
    { id: "privacy", label: "Privacy", icon: ShieldCheck },
    { id: "blocked", label: "Blocked contacts", icon: Ban },
  ] as const;
  const links = [
    { href: "/backup", label: "Chat backup", icon: CloudUpload },
    { href: "/alerts", label: "Price alerts", icon: Bell },
    { href: "/saved", label: "Saved products", icon: Bookmark },
  ];

  return (
    <Panel title="Settings">
      {session ? (
        <>
          <p className="px-4 pt-3 text-xs text-zinc-500">{session.phone}</p>
          <ProfileForm />
          {sections.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={row} onClick={() => setSection(id)}>
              <Icon className="size-4 text-zinc-400" />
              {label}
              {id === "devices" && waiting > 0 && <span className="ml-auto text-xs text-emerald-400">{waiting} waiting</span>}
            </button>
          ))}
        </>
      ) : (
        <Link href="/login" className={row}>Sign in</Link>
      )}
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className={row}>
          <Icon className="size-4 text-zinc-400" />
          {label}
        </Link>
      ))}
      {session && (
        <button
          type="button"
          className={row}
          onClick={() => {
            // Reads the token before the session is cleared.
            void stopPush().catch(() => undefined);
            clearSession();
          }}
        >
          <LogOut className="size-4 text-zinc-400" />
          Logout
        </button>
      )}
    </Panel>
  );
}
