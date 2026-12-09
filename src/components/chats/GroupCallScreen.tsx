"use client";

import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff, X } from "lucide-react";
import type { GroupCalls } from "@/hooks/use-group-call";
import { cn } from "@/lib/utils";
import { Stream } from "./CallScreen";

const round = "flex size-14 items-center justify-center rounded-full text-white";

/** Ringing and in-call view for a group: one tile per person. */
export function GroupCallScreen({ calls, nameOf }: { calls: GroupCalls; nameOf: (userId: number) => string }) {
  const { call, error, clearError, join, leave, toggle } = calls;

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

  const tile = "relative flex min-h-32 items-center justify-center overflow-hidden rounded-2xl bg-shade-900";
  const label = "absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white";

  return (
    <div role="dialog" aria-label="Group call" className="fixed inset-0 z-50 flex flex-col gap-4 bg-shade-950 p-4">
      <div className="text-center">
        <p className="text-xl font-semibold text-white">{call.name}</p>
        <p className="text-sm text-shade-400" role="status">
          {call.phase === "incoming"
            ? `Incoming group ${call.video ? "video" : "voice"} call`
            : call.remotes.length
              ? `${call.remotes.length + 1} in the call`
              : "Waiting for others..."}
        </p>
      </div>

      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
        {call.local && (
          <div className={tile}>
            <Stream stream={call.local} muted className={cn("size-full object-cover", !call.video && "sr-only")} />
            <span className={label}>You</span>
          </div>
        )}
        {call.remotes.map(({ userId, stream }) => (
          <div key={userId} className={tile} data-testid="remote">
            <Stream stream={stream} className={cn("size-full object-cover", !call.video && "sr-only")} />
            <span className={label}>{nameOf(userId)}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-5">
        {call.phase === "incoming" ? (
          <>
            <button type="button" onClick={leave} aria-label="Decline" className={cn(round, "bg-rose-600")}>
              <PhoneOff className="size-6" />
            </button>
            <button type="button" onClick={join} aria-label="Answer" className={cn(round, "bg-brand-600")}>
              {call.video ? <Video className="size-6" /> : <Phone className="size-6" />}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => toggle("audio")} aria-label={call.muted ? "Unmute" : "Mute"} className={cn(round, "bg-shade-800")}>
              {call.muted ? <MicOff className="size-6" /> : <Mic className="size-6" />}
            </button>
            {call.video && (
              <button type="button" onClick={() => toggle("video")} aria-label={call.cameraOff ? "Camera on" : "Camera off"} className={cn(round, "bg-shade-800")}>
                {call.cameraOff ? <VideoOff className="size-6" /> : <Video className="size-6" />}
              </button>
            )}
            <button type="button" onClick={leave} aria-label="End call" className={cn(round, "bg-rose-600")}>
              <PhoneOff className="size-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
