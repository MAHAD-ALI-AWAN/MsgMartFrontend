"use client";

import { useEffect, useRef, useState } from "react";
import { Bluetooth, Lock, Mic, MicOff, Phone, PhoneOff, RefreshCw, Video, VideoOff, Volume2, X } from "lucide-react";
import { isNativeApp } from "@/lib/native-push";
import { MsgMartNativePlugin } from "@/lib/notify-key";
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

function Option({ label, onClick, active, danger, children }: { label: string; onClick: () => void; active?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={active} className="flex flex-col items-center gap-1 text-[11px] text-shade-200">
      <span className={cn(round, danger ? "bg-rose-600 hover:bg-rose-500" : active ? "bg-white text-shade-950" : "bg-shade-800 hover:bg-shade-700")}>{children}</span>
      {label}
    </button>
  );
}

type Route = "earpiece" | "speaker" | "bluetooth";
const ROUTE_LABEL: Record<Route, string> = { earpiece: "Phone", speaker: "Speaker", bluetooth: "Bluetooth" };

const round = "flex size-14 items-center justify-center rounded-full text-white";

/** Full-screen ringing and in-call view. */
export function CallScreen({ calls, person }: { calls: Calls; person?: { initials: string; image?: string } }) {
  const { call, error, clearError, accept, hangUp, toggle, flip, requestVideo, acceptUpgrade, declineUpgrade } = calls;
  const phase = call?.phase;
  const inCall = Boolean(call);
  const video = Boolean(call?.video);
  const [route, setRoute] = useState<Route>("earpiece");
  const [bluetooth, setBluetooth] = useState(false);

  // A video call starts on the loudspeaker, a voice call at the ear; the phone's audio goes back to normal after.
  useEffect(() => {
    if (!inCall || !isNativeApp()) return;
    const first: Route = video ? "speaker" : "earpiece";
    // Resets the button for each new call.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoute(first);
    void MsgMartNativePlugin.audioRoutes().then((found) => setBluetooth(found.bluetooth)).catch(() => undefined);
    void MsgMartNativePlugin.setAudioRoute({ route: first, inCall: true, video }).catch(() => undefined);
    return () => void MsgMartNativePlugin.setAudioRoute({ route: "earpiece", inCall: false }).catch(() => undefined);
  }, [inCall, video]);

  function nextRoute() {
    const order: Route[] = bluetooth ? ["earpiece", "speaker", "bluetooth"] : ["earpiece", "speaker"];
    const next = order[(order.indexOf(route) + 1) % order.length];
    setRoute(next);
    void MsgMartNativePlugin.setAudioRoute({ route: next, inCall: true, video }).catch(() => undefined);
  }

  // Once the call is no longer ringing here, the phone's own ringing notification goes too.
  useEffect(() => {
    if (phase !== "incoming" && isNativeApp()) void MsgMartNativePlugin.dismissCall().catch(() => undefined);
  }, [phase]);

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

      {call.upgrade === "offered" && (
        <div role="alertdialog" aria-label="Switch to video" className="relative z-10 mb-3 flex items-center gap-3 rounded-2xl bg-shade-900/95 px-4 py-3 text-sm text-white shadow-xl">
          <p className="flex-1">{call.name} wants to switch to a video call.</p>
          <button type="button" onClick={declineUpgrade} className="rounded-full bg-shade-700 px-3 py-1.5 text-xs font-medium">
            Not now
          </button>
          <button type="button" onClick={() => void acceptUpgrade()} className="rounded-full bg-brand-500 px-3 py-1.5 text-xs font-medium text-shade-950">
            Switch
          </button>
        </div>
      )}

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
          <div className="flex flex-wrap items-end justify-center gap-4">
            <Option label={call.muted ? "Unmute" : "Mute"} onClick={() => toggle("audio")} active={call.muted}>
              {call.muted ? <MicOff className="size-6" /> : <Mic className="size-6" />}
            </Option>
            {isNativeApp() && (
              <Option label={ROUTE_LABEL[route]} active={route !== "earpiece"} onClick={nextRoute}>
                {route === "bluetooth" ? <Bluetooth className="size-6" /> : route === "speaker" ? <Volume2 className="size-6" /> : <Phone className="size-6" />}
              </Option>
            )}
            {!call.video && call.phase === "connected" && (
              <Option label={call.upgrade === "asking" ? "Asking..." : "Video"} onClick={() => void requestVideo()} active={call.upgrade === "asking"}>
                <Video className="size-6" />
              </Option>
            )}
            {call.video && (
              <>
                <Option label={call.cameraOff ? "Camera on" : "Camera off"} onClick={() => toggle("video")} active={call.cameraOff}>
                  {call.cameraOff ? <VideoOff className="size-6" /> : <Video className="size-6" />}
                </Option>
                <Option label="Flip" onClick={() => void flip()}>
                  <RefreshCw className="size-6" />
                </Option>
              </>
            )}
            <Option label="End" onClick={hangUp} danger>
              <PhoneOff className="size-6" />
            </Option>
          </div>
        )}
      </div>
    </div>
  );
}
