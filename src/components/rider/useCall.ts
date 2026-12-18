"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { supportApi } from "@/lib/support";

/** An incoming voice call from MsgMart support: answer, talk, hang up. The rider cannot start a call. */
export function useCall() {
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLElement[]>([]);
  const [state, setState] = useState<"idle" | "joining" | "talking">("idle");
  const [error, setError] = useState("");

  const leave = useCallback(() => {
    void room.current?.disconnect();
    room.current = null;
    audio.current.forEach((element) => element.remove());
    audio.current = [];
    setState("idle");
  }, []);
  useEffect(() => leave, [leave]);

  async function answer(chatId: number) {
    setState("joining");
    setError("");
    try {
      const pass = await supportApi<{ url: string; token: string }>(`chat/${chatId}/call/answer`, {});
      const { Room, RoomEvent, Track } = await import("livekit-client");
      const next = new Room();
      room.current = next;
      next.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const element = track.attach();
        document.body.appendChild(element);
        audio.current.push(element);
      });
      // The admin ending the call empties the room.
      next.on(RoomEvent.ParticipantDisconnected, () => { if (next.remoteParticipants.size === 0) leave(); });
      next.on(RoomEvent.Disconnected, () => setState("idle"));
      await next.connect(pass.url, pass.token);
      await next.localParticipant.setMicrophoneEnabled(true);
      setState("talking");
    } catch (problem) {
      leave();
      setError(problem instanceof Error ? problem.message : "The call could not start.");
    }
  }

  async function decline(chatId: number) {
    await supportApi(`chat/${chatId}/call/decline`, {}).catch(() => undefined);
  }

  return { state, error, answer, decline, leave };
}
