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
  /** Switching a voice call to video: I asked ("asking") or they did ("offered"). */
  upgrade?: "asking" | "offered";
}

export const RING_MS = 45 * 1000;

// How far this device's clock is from the server's, which stamps every message.
let clockOffset = 0;
export function noteServerTime(iso: string | undefined) {
  const server = Date.parse(iso ?? "");
  if (server) clockOffset = server - Date.now();
}
/** How long ago the server received something, whatever this device's clock says. */
export const ageOf = (sentAt: string) => Date.now() + clockOffset - Date.parse(sentAt);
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
  /** Their offer to add video, until I answer it. */
  upgradeOffer?: string;
  upgradeSender?: RTCRtpSender;
  connectedAt?: number;
  timer?: ReturnType<typeof setTimeout>;
}

export function useCall(options: {
  send: (peerId: number, signal: CallSignal, silent: boolean, callEnd?: boolean) => Promise<unknown>;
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

  const signal = (peerId: number, value: CallSignal, silent = true, callEnd = false) =>
    latest.current.send(peerId, value, silent, callEnd).catch(() => undefined);

  const hangUp = useCallback(
    (note?: string) => {
      const current = active.current;
      if (!current) return;
      // A call I started and nobody picked up: the other phone, if closed, stops ringing.
      void signal(current.peerId, { action: "end", callId: current.callId }, true, !current.offer && !current.connectedAt);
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
      // Cancelled or answered while the offer was on its way: no timer is wanted.
      if (active.current !== current || connection.signalingState !== "have-local-offer") return;
      current.timer = setTimeout(() => {
        if (active.current === current) hangUp("no answer");
      }, RING_MS);
    } catch (problem) {
      if (active.current !== current) return;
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
      if (active.current !== current) return;
      if (problem instanceof DOMException) blocked();
      else setError("The call could not be answered.");
      hangUp("failed");
    }
  }

  /** The steps of switching a voice call to video. True when the signal was one of them. */
  function receiveUpgrade(current: Active, value: CallSignal) {
    if (value.action === "upgrade" && value.sdp && current.connectedAt && !current.video && !current.upgradeOffer) {
      current.upgradeOffer = value.sdp;
      setCall((view) => view && { ...view, upgrade: "offered" });
      return true;
    }
    if (value.action === "upgrade-answer" && value.sdp && current.upgradeSender) {
      current.upgradeSender = undefined;
      current.video = true;
      void current.connection?.setRemoteDescription({ type: "answer", sdp: value.sdp }).catch(() => hangUp("failed"));
      setCall((view) => view && { ...view, video: true, upgrade: undefined });
      return true;
    }
    if (value.action === "upgrade-decline" && current.upgradeSender) {
      void takeBackVideo(current);
      setError("They chose to stay on a voice call.");
      return true;
    }
    return false;
  }

  /** Handles a signal that arrived from the other person. */
  function receive(peerId: number, name: string, sentAt: string, value: CallSignal) {
    const current = active.current;
    if (value.action === "offer") {
      if (ageOf(sentAt) > RING_MS) {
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
    if (value.action.startsWith("upgrade") && receiveUpgrade(current, value)) return;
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

  /** Drops the camera I added for a video request that was turned down or could not be sent. */
  async function takeBackVideo(current: Active) {
    const connection = current.connection;
    if (connection?.signalingState === "have-local-offer") await connection.setLocalDescription({ type: "rollback" }).catch(() => undefined);
    if (current.upgradeSender) connection?.removeTrack(current.upgradeSender);
    current.upgradeSender = undefined;
    current.stream?.getVideoTracks().forEach((track) => {
      track.stop();
      current.stream?.removeTrack(track);
    });
    setCall((view) => view && { ...view, upgrade: undefined, local: current.stream && new MediaStream(current.stream.getTracks()) });
  }

  /** Asks to turn this voice call into a video call. The other person decides. */
  async function requestVideo() {
    const current = active.current;
    const connection = current?.connection;
    if (!current || !connection || !current.stream || current.video || !current.connectedAt || current.upgradeSender) return;
    try {
      const camera = (await navigator.mediaDevices.getUserMedia({ video: true })).getVideoTracks()[0];
      current.stream.addTrack(camera);
      current.upgradeSender = connection.addTrack(camera, current.stream);
      await connection.setLocalDescription(await connection.createOffer());
      await gathered(connection);
      setCall((view) => view && { ...view, upgrade: "asking", local: new MediaStream(current.stream!.getTracks()) });
      await latest.current.send(current.peerId, { action: "upgrade", callId: current.callId, sdp: connection.localDescription!.sdp }, true);
    } catch (problem) {
      if (problem instanceof DOMException) blocked();
      else setError("Video could not be started.");
      await takeBackVideo(current);
    }
  }

  /** They asked for video and I said yes. */
  async function acceptUpgrade() {
    const current = active.current;
    const connection = current?.connection;
    const offer = current?.upgradeOffer;
    if (!current || !connection || !current.stream || !offer) return;
    current.upgradeOffer = undefined;
    try {
      const camera = (await navigator.mediaDevices.getUserMedia({ video: true })).getVideoTracks()[0];
      await connection.setRemoteDescription({ type: "offer", sdp: offer });
      current.stream.addTrack(camera);
      connection.addTrack(camera, current.stream);
      await connection.setLocalDescription(await connection.createAnswer());
      await gathered(connection);
      current.video = true;
      setCall((view) => view && { ...view, video: true, upgrade: undefined, local: new MediaStream(current.stream!.getTracks()) });
      await signal(current.peerId, { action: "upgrade-answer", callId: current.callId, sdp: connection.localDescription!.sdp });
    } catch (problem) {
      if (problem instanceof DOMException) blocked();
      else setError("Video could not be started.");
      setCall((view) => view && { ...view, upgrade: undefined });
      void signal(current.peerId, { action: "upgrade-decline", callId: current.callId });
    }
  }

  function declineUpgrade() {
    const current = active.current;
    if (!current?.upgradeOffer) return;
    current.upgradeOffer = undefined;
    setCall((view) => view && { ...view, upgrade: undefined });
    void signal(current.peerId, { action: "upgrade-decline", callId: current.callId });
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

  return { call, error, clearError: () => setError(""), start, accept, receive, hangUp: decline, takenElsewhere, toggle, flip, requestVideo, acceptUpgrade, declineUpgrade };
}

export type Calls = ReturnType<typeof useCall>;
