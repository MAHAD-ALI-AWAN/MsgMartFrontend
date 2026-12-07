// Group calls: every pair of people in the call has its own WebRTC connection.
// Signals travel inside encrypted messages, like the rest.
import { useCallback, useEffect, useRef, useState } from "react";
import type { CallSignal } from "@/lib/e2ee/engine";
import { gathered, iceServers, RING_MS } from "./use-call";

// Each person sends their video to every other, so groups stay small.
const MAX_PEOPLE = 8;

export interface GroupCallView {
  groupId: string;
  name: string;
  video: boolean;
  phase: "incoming" | "joined";
  local?: MediaStream;
  remotes: Array<{ userId: number; stream: MediaStream }>;
  muted: boolean;
  cameraOff: boolean;
}

interface Active {
  groupId: string;
  callId: string;
  video: boolean;
  members: number[];
  caller: number;
  joined: boolean;
  stream?: MediaStream;
  peers: Map<number, RTCPeerConnection>;
  timer?: ReturnType<typeof setTimeout>;
}

export function useGroupCall(options: {
  myId: number;
  send: (userId: number, groupId: string, signal: CallSignal, ring?: boolean) => Promise<unknown>;
  /** Tells my other devices that this one dealt with the ringing. */
  taken: (signal: CallSignal) => void;
  log: (groupId: string, video: boolean, outgoing: boolean, note: string) => void;
}) {
  const [call, setCall] = useState<GroupCallView | null>(null);
  const [error, setError] = useState("");
  const active = useRef<Active | null>(null);
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  const signal = (current: Active, userId: number, action: CallSignal["action"], sdp?: string, ring?: boolean) =>
    latest.current
      .send(userId, current.groupId, { action, callId: current.callId, video: current.video, groupId: current.groupId, sdp }, ring)
      .catch(() => undefined);

  const others = (current: Active) => current.members.filter((id) => id !== latest.current.myId);

  const end = useCallback((note: string) => {
    const current = active.current;
    if (!current) return;
    active.current = null;
    clearTimeout(current.timer);
    current.stream?.getTracks().forEach((track) => track.stop());
    current.peers.forEach((connection) => connection.close());
    setCall(null);
    latest.current.log(current.groupId, current.video, current.caller === latest.current.myId, note);
  }, []);

  function drop(current: Active, userId: number) {
    current.peers.get(userId)?.close();
    current.peers.delete(userId);
    setCall((view) => view && { ...view, remotes: view.remotes.filter((item) => item.userId !== userId) });
  }

  function connection(current: Active, userId: number) {
    drop(current, userId);
    const peer = new RTCPeerConnection({ iceServers: iceServers() });
    current.peers.set(userId, peer);
    current.stream!.getTracks().forEach((track) => peer.addTrack(track, current.stream!));
    peer.ontrack = (event) =>
      setCall((view) => view && { ...view, remotes: [...view.remotes.filter((item) => item.userId !== userId), { userId, stream: event.streams[0] }] });
    peer.onconnectionstatechange = () => {
      if (active.current === current && current.peers.get(userId) === peer && peer.connectionState === "failed") drop(current, userId);
    };
    return peer;
  }

  /** Turns the camera and microphone on and tells the group. */
  async function enter(current: Active, announce: "invite" | "join") {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: current.video });
      if (active.current !== current) return stream.getTracks().forEach((track) => track.stop());
      current.stream = stream;
      current.joined = true;
      setCall((view) => view && { ...view, phase: "joined", local: stream });
      for (const userId of others(current)) void signal(current, userId, announce, undefined, announce === "invite");
    } catch {
      setError("Allow the microphone (and camera) to make calls.");
      end("failed");
    }
  }

  function begin(groupId: string, name: string, video: boolean, members: number[], callId: string, caller: number) {
    const current: Active = { groupId, callId, video, members, caller, joined: false, peers: new Map() };
    active.current = current;
    setError("");
    setCall({ groupId, name, video, phase: "incoming", remotes: [], muted: false, cameraOff: false });
    return current;
  }

  async function start(groupId: string, name: string, video: boolean, members: number[]) {
    if (active.current) return;
    const current = begin(groupId, name, video, members, crypto.randomUUID(), latest.current.myId);
    setCall((view) => view && { ...view, phase: "joined" });
    await enter(current, "invite");
    // Nobody came.
    current.timer = setTimeout(() => {
      if (active.current === current && current.peers.size === 0) leave();
    }, RING_MS);
  }

  async function join() {
    const current = active.current;
    if (!current || current.joined) return;
    clearTimeout(current.timer);
    latest.current.taken({ action: "taken", callId: current.callId, groupId: current.groupId });
    await enter(current, "join");
  }

  function leave() {
    const current = active.current;
    if (!current) return;
    if (current.joined) {
      for (const userId of others(current)) void signal(current, userId, "leave");
    } else {
      latest.current.taken({ action: "taken", callId: current.callId, groupId: current.groupId });
    }
    end(current.joined ? "ended" : "declined");
  }

  async function negotiate(task: () => Promise<void>, current: Active, userId: number) {
    await task().catch(() => drop(current, userId));
  }

  function receive(group: { groupId: string; name: string; members: number[] }, userId: number, sentAt: string, value: CallSignal, busy: boolean) {
    const current = active.current;
    if (value.action === "invite") {
      if (current || busy || Date.now() - Date.parse(sentAt) > RING_MS) {
        if (!current) latest.current.log(group.groupId, Boolean(value.video), false, "missed");
        return;
      }
      const next = begin(group.groupId, group.name, Boolean(value.video), group.members, value.callId, userId);
      next.timer = setTimeout(() => end("missed"), RING_MS);
      return;
    }
    if (!current || current.callId !== value.callId || current.groupId !== group.groupId) return;
    if (value.action === "leave") {
      if (current.joined) drop(current, userId);
      else if (userId === current.caller) end("missed");
      return;
    }
    if (!current.joined) return;
    // Membership may have changed since the call began.
    current.members = group.members;
    if (value.action === "join" && (current.peers.has(userId) || current.peers.size < MAX_PEOPLE - 1)) {
      const peer = connection(current, userId);
      void negotiate(async () => {
        await peer.setLocalDescription(await peer.createOffer());
        await gathered(peer);
        if (active.current === current) await signal(current, userId, "offer", peer.localDescription!.sdp);
      }, current, userId);
    } else if (value.action === "offer" && value.sdp) {
      // If both offered at once, the one with the lower id wins.
      if (current.peers.get(userId)?.signalingState === "have-local-offer" && latest.current.myId < userId) return;
      const peer = connection(current, userId);
      void negotiate(async () => {
        await peer.setRemoteDescription({ type: "offer", sdp: value.sdp });
        await peer.setLocalDescription(await peer.createAnswer());
        await gathered(peer);
        if (active.current === current) await signal(current, userId, "answer", peer.localDescription!.sdp);
      }, current, userId);
    } else if (value.action === "answer" && value.sdp) {
      const peer = current.peers.get(userId);
      if (peer?.signalingState === "have-local-offer") void negotiate(() => peer.setRemoteDescription({ type: "answer", sdp: value.sdp }), current, userId);
    }
  }

  /** Another of my devices answered or declined. */
  function takenElsewhere(callId: string) {
    const current = active.current;
    if (!current || current.callId !== callId || current.joined) return;
    active.current = null;
    clearTimeout(current.timer);
    setCall(null);
  }

  function toggle(kind: "audio" | "video") {
    active.current?.stream?.getTracks().filter((track) => track.kind === kind).forEach((track) => (track.enabled = !track.enabled));
    setCall((view) => view && (kind === "audio" ? { ...view, muted: !view.muted } : { ...view, cameraOff: !view.cameraOff }));
  }

  return { call, error, clearError: () => setError(""), start, join, leave, receive, takenElsewhere, toggle };
}

export type GroupCalls = ReturnType<typeof useGroupCall>;
