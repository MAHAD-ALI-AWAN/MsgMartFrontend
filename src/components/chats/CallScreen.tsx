"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, Mic, MicOff, Phone, PhoneOff, Video, VideoOff, X } from "lucide-react";
import type { Calls } from "@/hooks/use-call";
import { ThreadAvatar } from "@/components/chats/ThreadAvatar";
import { startTone } from "@/lib/call-tones";
import { cn } from "@/lib/utils";

export function Stream({ stream, muted, className }: { stream?: MediaStream; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream ?? null;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((now - since) / 1000));
  return <>{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}</>;
}

const round = "flex size-14 items-center justify-center rounded-full text-white";

/** Full-screen ringing and in-call view. */
export function CallScreen({ calls, person }: { calls: Calls; person?: { initials: string; image?: string } }) {
  const { call, error, clearError, accept, hangUp, toggle } = calls;
  const phase = call?.phase;

  // "Beep beep" while their phone rings; a ringtone while mine does.
  useEffect(() => {
    if (phase !== "ringing" && phase !== "incoming") return;
    return startTone(phase === "ringing" ? "ringback" : "ringtone");
  }, [phase]);

  if (!call) {
    if (!error) return null;
    return (
      <div role="alert" className="fixed inset-x-4 top-4 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-xl border border-rose-500/40 bg-shade-900 p-3 text-sm text-rose-200 shadow-xl">
        <p className="flex-1">{error}</p>
        <button type="button" onClick={clearError} aria-label="Close">
          <X className="size-4" />
        </button>
      </div>
    );
  }

  const status = {
    outgoing: "Connecting...",
    ringing: "Ringing...",
    incoming: `Incoming ${call.video ? "video" : "voice"} call`,
    connecting: "Connecting...",
    connected: "",
  }[call.phase];

  return (
    <div role="dialog" aria-label="Call" className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-shade-950 p-6">
      {/* Also plays the other side's voice on voice calls. */}
      <Stream
        stream={call.remote}
        className={cn("absolute inset-0 size-full object-cover", (!call.video || call.phase !== "connected") && "sr-only")}
      />
      {call.video && call.local && (
        <Stream stream={call.local} muted className="absolute right-4 bottom-28 z-10 w-28 rounded-xl border border-shade-700 sm:w-44" />
      )}

      {/* Their picture in the middle, until their video shows. */}
      {(!call.video || call.phase !== "connected") && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <ThreadAvatar
            className={cn("size-40 text-4xl", call.phase === "ringing" || call.phase === "incoming" ? "animate-pulse" : "")}
            initials={person?.initials ?? call.name.slice(0, 1).toUpperCase()}
            image={person?.image}
          />
        </div>
      )}

      <div className="relative z-10 mt-10 flex flex-col items-center gap-2 rounded-2xl bg-black/50 px-5 py-3 text-center">
        <p className="text-2xl font-semibold text-white drop-shadow">{call.name}</p>
        <p className="text-sm text-shade-300 drop-shadow" role="status">
          {call.phase === "connected" && call.since ? <Timer since={call.since} /> : status}
        </p>
        <p className="flex items-center gap-1 text-[11px] text-shade-300">
          <Lock className="size-3" />
          Encrypted between your devices
        </p>
      </div>

      <div className="relative z-10 mb-4 flex items-center gap-5">
        {call.phase === "incoming" ? (
          <>
            <button type="button" onClick={hangUp} aria-label="Decline" className={cn(round, "bg-rose-600 hover:bg-rose-500")}>
              <PhoneOff className="size-6" />
            </button>
            <button type="button" onClick={accept} aria-label="Answer" className={cn(round, "bg-brand-600 hover:bg-brand-500")}>
              {call.video ? <Video className="size-6" /> : <Phone className="size-6" />}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => toggle("audio")} aria-label={call.muted ? "Unmute" : "Mute"} className={cn(round, "bg-shade-800 hover:bg-shade-700")}>
              {call.muted ? <MicOff className="size-6" /> : <Mic className="size-6" />}
            </button>
            {call.video && (
              <button type="button" onClick={() => toggle("video")} aria-label={call.cameraOff ? "Camera on" : "Camera off"} className={cn(round, "bg-shade-800 hover:bg-shade-700")}>
                {call.cameraOff ? <VideoOff className="size-6" /> : <Video className="size-6" />}
              </button>
            )}
            <button type="button" onClick={hangUp} aria-label="End call" className={cn(round, "bg-rose-600 hover:bg-rose-500")}>
              <PhoneOff className="size-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
