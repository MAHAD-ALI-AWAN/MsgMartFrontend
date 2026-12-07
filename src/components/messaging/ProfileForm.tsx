"use client";

import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { ThreadAvatar } from "@/components/chats/ThreadAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { messagesApi } from "@/lib/e2ee/api";
import type { Profile } from "@/lib/e2ee/groups";
import { useMessaging } from "./MessagingProvider";

const SIZE = 160;

/** A small square JPEG from the middle of the chosen picture. */
async function toAvatar(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function ProfileForm() {
  const { secure } = useMessaging();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [note, setNote] = useState("");
  const myId = secure.myId;

  useEffect(() => {
    if (!myId) return;
    let active = true;
    messagesApi<{ profiles: Profile[] }>("profiles", { ids: [myId] })
      .then(({ profiles }) => {
        if (!active || !profiles[0]) return;
        setName(profiles[0].name);
        setAvatar(profiles[0].avatar);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [myId]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      await messagesApi("profile", { name: name.trim(), avatar });
      setNote("Saved.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not save.");
    }
  }

  return (
    <form onSubmit={save} className="space-y-2 border-b border-zinc-800 p-4">
      <div className="flex items-center gap-4">
        <label className="relative cursor-pointer" title="Choose photo">
          <ThreadAvatar className="size-16" initials={name.slice(0, 2).toUpperCase() || "?"} image={avatar || undefined} />
          <span className="absolute -right-1 -bottom-1 rounded-full bg-emerald-600 p-1 text-white">
            <Camera className="size-3.5" />
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Choose photo"
            data-testid="avatar-file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) toAvatar(file).then(setAvatar).catch(() => setNote("That picture could not be read."));
            }}
          />
        </label>
        <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="Your name" aria-label="Your name" className="border-zinc-800 bg-zinc-900 text-white" />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={!myId} className="bg-emerald-600 text-white hover:bg-emerald-500">
          Save profile
        </Button>
        {avatar && (
          <button type="button" onClick={() => setAvatar("")} className="text-xs text-zinc-400">
            Remove photo
          </button>
        )}
        {note && <p className="text-xs text-zinc-300" role="status">{note}</p>}
      </div>
      <p className="text-[11px] text-zinc-500">Your contacts and group members see these. Unlike messages, they are not end-to-end encrypted.</p>
    </form>
  );
}
