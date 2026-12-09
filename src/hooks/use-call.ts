// Voice and video calls over WebRTC, which encrypts media between the two devices.
// The offer and answer travel inside encrypted messages, so the server cannot swap
// the keys of a call.
import { useCallback, useEffect, useRef, useState } from "react";
import type { CallSignal } from "@/lib/e2ee/engine";

export type CallPhase = "outgoing" | "ringing" | "incoming" | "connecting" | "connected";

export interface CallView {
  peerId: number;
  name: string;
  video: boolean;
  phase: CallPhase;
  since?: number;
  local?: MediaStream;
  remote?: MediaStream;
  muted: boolean;
  cameraOff: boolean;
}

export const RING_MS = 45 * 1000;
const ICE_WAIT_MS = 4000;

// STUN lets two devices find each other. Strict networks also need a TURN relay.
export function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: process.env.NEXT_PUBLIC_STUN_URL ?? "stun:stun.l.google.com:19302" }];
  const turn = process.env.NEXT_PUBLIC_TURN_URL;
  if (turn) {
    servers.push({ urls: turn, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL });
  }
  return servers;
}

/** One message carries every network candidate, so wait for them to be collected. */
export function gathered(connection: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (connection.iceGatheringState === "complete") return resolve();
    const timer = setTimeout(resolve, ICE_WAIT_MS);
    connection.addEventListener("icegatheringstatechange", () => {
      if (connection.iceGatheringState !== "complete") return;
      clearTimeout(timer);
      resolve();
    });
  });
}

interface Active {
  peerId: number;
  callId: string;
  video: boolean;
  connection?: RTCPeerConnection;
  stream?: MediaStream;
  offer?: string;
  facing?: "user" | "environment";
  connectedAt?: number;
  timer?: ReturnType<typeof setTimeout>;
}

export function useCall(options: {
  send: (peerId: number, signal: CallSignal, silent: boolean) => Promise<unknown>;
  /** Writes a line such as "Missed video call" into the chat and the call list. */
  log: (peerId: number, text: string, info: { video: boolean; outgoing: boolean; missed: boolean }) => void;
  /** Tells my other devices that this one dealt with the ringing. */
  taken: (signal: CallSignal) => void;
}) {
  const [call, setCall] = useState<CallView | null>(null);
  const [error, setError] = useState("");
  const active = useRef<Active | null>(null);
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  const finish = useCallback((note?: string) => {
    const current = active.current;
    if (!current) return;
    active.current = null;
    clearTimeout(current.timer);
    current.stream?.getTracks().forEach((track) => track.stop());
    current.connection?.close();
    setCall(null);
    const kind = current.video ? "Video call" : "Voice call";
    const seconds = current.connectedAt ? Math.round((Date.now() - current.connectedAt) / 1000) : 0;
    const length = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    latest.current.log(current.peerId, current.connectedAt ? `${kind} · ${length}` : `${kind} · ${note ?? "not answered"}`, {
      video: current.video,
      outgoing: !current.offer,
      missed: !current.connectedAt,
    });
  }, []);

  const signal = (peerId: number, value: CallSignal, silent = true) =>
    latest.current.send(peerId, value, silent).catch(() => undefined);

  const hangUp = useCallback(
    (note?: string) => {
      const current = active.current;
      if (!current) return;
      void signal(current.peerId, { action: "end", callId: current.callId });
      finish(note);
    },
    [finish]
  );

  async function media(video: boolean) {
    return navigator.mediaDevices.getUserMedia({ audio: true, video });
  }

  function connect(current: Active, stream: MediaStream) {
    const connection = new RTCPeerConnection({ iceServers: iceServers() });
    current.connection = connection;
    current.stream = stream;
    stream.getTracks().forEach((track) => connection.addTrack(track, stream));
    connection.ontrack = (event) => setCall((view) => view && { ...view, remote: event.streams[0] });
    connection.onconnectionstatechange = () => {
      if (active.current !== current) return;
      if (connection.connectionState === "connected" && !current.connectedAt) {
        clearTimeout(current.timer);
        current.connectedAt = Date.now();
        setCall((view) => view && { ...view, phase: "connected", since: current.connectedAt });
      } else if (connection.connectionState === "failed") {
        setError("The call could not connect on this network.");
        hangUp("failed");
      }
    };
    return connection;
  }

  const blocked = () => setError("Allow the microphone (and camera) to make calls.");

  async function start(peerId: number, name: string, video: boolean) {
    if (active.current) return;
    setError("");
    const current: Active = { peerId, callId: crypto.randomUUID(), video };
    active.current = current;
    setCall({ peerId, name, video, phase: "outgoing", muted: false, cameraOff: false });
    try {
      const stream = await media(video);
      if (active.current !== current) return stream.getTracks().forEach((track) => track.stop());
      const connection = connect(current, stream);
      setCall((view) => view && { ...view, local: stream });
      await connection.setLocalDescription(await connection.createOffer());
      await gathered(connection);
      if (active.current !== current) return;
      await latest.current.send(peerId, { action: "offer", callId: current.callId, video, sdp: connection.localDescription!.sdp }, false);
      current.timer = setTimeout(() => hangUp("no answer"), RING_MS);
    } catch (problem) {
      if (problem instanceof DOMException) blocked();
      else setError("The call could not be started.");
      finish("failed");
    }
  }

  async function accept() {
    const current = active.current;
    if (!current?.offer || current.connection) return;
    clearTimeout(current.timer);
    latest.current.taken({ action: "taken", callId: current.callId });
    setCall((view) => view && { ...view, phase: "connecting" });
    try {
      const stream = await media(current.video);
      if (active.current !== current) return stream.getTracks().forEach((track) => track.stop());
      const connection = connect(current, stream);
      setCall((view) => view && { ...view, local: stream });
      await connection.setRemoteDescription({ type: "offer", sdp: current.offer });
      await connection.setLocalDescription(await connection.createAnswer());
      await gathered(connection);
      if (active.current !== current) return;
      await latest.current.send(current.peerId, { action: "answer", callId: current.callId, sdp: connection.localDescription!.sdp }, true);
    } catch (problem) {
      if (problem instanceof DOMException) blocked();
      else setError("The call could not be answered.");
      hangUp("failed");
    }
  }

  /** Handles a signal that arrived from the other person. */
  function receive(peerId: number, name: string, sentAt: string, value: CallSignal) {
    const current = active.current;
    if (value.action === "offer") {
      if (Date.now() - Date.parse(sentAt) > RING_MS) {
        latest.current.log(peerId, `Missed ${value.video ? "video" : "voice"} call`, { video: Boolean(value.video), outgoing: false, missed: true });
      } else if (current) {
        void signal(peerId, { action: "busy", callId: value.callId });
      } else if (value.sdp) {
        const incoming: Active = { peerId, callId: value.callId, video: Boolean(value.video), offer: value.sdp };
        active.current = incoming;
        incoming.timer = setTimeout(() => finish("missed"), RING_MS);
        setError("");
        setCall({ peerId, name, video: incoming.video, phase: "incoming", muted: false, cameraOff: false });
        // Tells the caller this phone is ringing, so their screen can say so.
        void signal(peerId, { action: "ringing", callId: value.callId });
      }
      return;
    }
    // Anything else must belong to the call going on, with the same person.
    if (!current || current.callId !== value.callId || current.peerId !== peerId) return;
    if (value.action === "ringing") {
      if (!current.offer) setCall((view) => (view?.phase === "outgoing" ? { ...view, phase: "ringing" } : view));
      return;
    }
    if (value.action === "answer" && value.sdp && current.connection?.signalingState === "have-local-offer") {
      clearTimeout(current.timer);
      setCall((view) => view && { ...view, phase: "connecting" });
      void current.connection.setRemoteDescription({ type: "answer", sdp: value.sdp }).catch(() => hangUp("failed"));
    } else if (value.action === "busy") {
      setError(`${name} is on another call.`);
      finish("busy");
    } else if (value.action === "end") {
      finish(current.offer ? "missed" : "declined");
    }
  }

  /** Another of my devices answered or declined. */
  function takenElsewhere(callId: string) {
    const current = active.current;
    if (!current || current.callId !== callId || current.connection) return;
    active.current = null;
    clearTimeout(current.timer);
    setCall(null);
  }

  /** Front camera or back camera, without dropping the call. */
  async function flip() {
    const current = active.current;
    const stream = current?.stream;
    const sender = current?.connection?.getSenders().find((item) => item.track?.kind === "video");
    if (!current || !stream || !sender) return;
    const facing = current.facing === "environment" ? "user" : "environment";
    // Some phones will not open a second camera while the first is on.
    stream.getVideoTracks().forEach((track) => {
      track.stop();
      stream.removeTrack(track);
    });
    try {
      const next = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } })).getVideoTracks()[0];
      await sender.replaceTrack(next);
      stream.addTrack(next);
      current.facing = facing;
      setCall((view) => view && { ...view, cameraOff: false, local: new MediaStream(stream.getTracks()) });
    } catch {
      setError("The camera could not be switched.");
    }
  }

  function toggle(kind: "audio" | "video") {
    const tracks = active.current?.stream?.getTracks().filter((track) => track.kind === kind) ?? [];
    tracks.forEach((track) => (track.enabled = !track.enabled));
    setCall((view) => view && (kind === "audio" ? { ...view, muted: !view.muted } : { ...view, cameraOff: !view.cameraOff }));
  }

  useEffect(() => () => hangUp(), [hangUp]);

  function decline() {
    const current = active.current;
    if (current?.offer && !current.connection) latest.current.taken({ action: "taken", callId: current.callId });
    hangUp(current?.offer ? "declined" : undefined);
  }

  return { call, error, clearError: () => setError(""), start, accept, receive, hangUp: decline, takenElsewhere, toggle, flip };
}

export type Calls = ReturnType<typeof useCall>;
