"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CloudUpload, Laptop, LogOut, Palette, ShieldCheck, Star } from "lucide-react";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import { LinkedDevices } from "@/components/messaging/LinkedDevices";
import { PrivacySettings } from "@/components/messaging/PrivacySettings";
import { ThemePicker } from "@/components/messaging/ThemePicker";
import { ProfileForm } from "@/components/messaging/ProfileForm";
import { Button } from "@/components/ui/button";
import { preview } from "@/lib/e2ee/apply";
import { stopPush } from "@/lib/push";
import { clearSession, useSession } from "@/lib/session";
import { DeleteAccount } from "./DeleteAccount";
import { Panel } from "./Panel";

export type Section = "devices" | "starred" | "blocked" | "privacy" | "theme";

const row = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-shade-200 hover:bg-shade-900";
const note = "px-4 py-6 text-center text-xs text-shade-500";

function Starred({ onOpen }: { onOpen: (threadId: string) => void }) {
  const { threads } = useMessaging();
  const starred = threads.flatMap((thread) => thread.messages.filter((m) => m.starred && !m.deleted).map((message) => ({ thread, message })));
  if (starred.length === 0) return <p className={note}>Star a message from its menu to keep it here.</p>;
  return starred.map(({ thread, message }) => (
    <button key={`${thread.id}-${message.id}`} type="button" onClick={() => onOpen(thread.id)} className="block w-full border-b border-shade-900 px-4 py-3 text-left hover:bg-shade-900">
      <span className="block text-xs text-brand-300">
        {message.sender === "buyer" ? "You" : thread.title} · {message.timestamp}
      </span>
      <span className="block truncate text-sm text-shade-200">{preview(message)}</span>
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
      <Button type="button" size="xs" variant="ghost" className="text-brand-300" onClick={() => void secure.decide(person.userId, "unblock").then(() => setVersion((v) => v + 1))}>
        Unblock
      </Button>
    </div>
  ));
}

export function SettingsPanel({ onOpen, start = null }: {
  onOpen: (threadId: string) => void;
  /** A section to open straight away. */
  start?: Section | null;
}) {
  const [section, setSection] = useState<Section | null>(start);
  /** Blocked contacts opened from Privacy go back there, as in WhatsApp. */
  const [fromPrivacy, setFromPrivacy] = useState(false);
  const { devices, secure } = useMessaging();
  const session = useSession();
  const waiting = devices.filter((device) => !device.approved).length;
  const unlinked = secure.status === "pending" || secure.status === "removed";

  if (section) {
    const title = { devices: "Linked devices", starred: "Starred messages", blocked: "Blocked contacts", privacy: "Privacy", theme: "Theme" }[section];
    return (
      <Panel
        title={title}
        onBack={() => {
          setSection(section === "blocked" && fromPrivacy ? "privacy" : null);
          setFromPrivacy(false);
        }}
      >
        {section === "devices" && <LinkedDevices />}
        {section === "starred" && <Starred onOpen={onOpen} />}
        {section === "blocked" && <Blocked />}
        {section === "theme" && <ThemePicker />}
        {section === "privacy" && (
          <PrivacySettings
            onBlocked={() => {
              setFromPrivacy(true);
              setSection("blocked");
            }}
          />
        )}
      </Panel>
    );
  }

  const sections = [
    { id: "devices", label: "Linked devices", icon: Laptop },
    { id: "starred", label: "Starred messages", icon: Star },
    { id: "privacy", label: "Privacy", icon: ShieldCheck },
    { id: "theme", label: "Theme", icon: Palette },
  ] as const;
  const links = [{ href: "/backup", label: "Chat backup", icon: CloudUpload }];

  return (
    <Panel hidden title="Settings">
      {session ? (
        <>
          <p className="px-4 pt-3 text-xs text-shade-500">{session.phone}</p>
          <ProfileForm />
          {sections.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={row} onClick={() => setSection(id)}>
              <Icon className="size-4 text-shade-400" />
              {label}
              {id === "devices" && unlinked && <span className="ml-auto text-xs text-amber-300">Not linked</span>}
              {id === "devices" && !unlinked && waiting > 0 && <span className="ml-auto text-xs text-brand-400">{waiting} waiting</span>}
            </button>
          ))}
        </>
      ) : (
        <Link href="/login" className={row}>Sign in</Link>
      )}
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className={row}>
          <Icon className="size-4 text-shade-400" />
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
          <LogOut className="size-4 text-shade-400" />
          Logout
        </button>
      )}
      {session && <DeleteAccount />}
    </Panel>
  );
}
