"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import InviteToMeetingButton from "./InviteToMeetingButton";
import { useSocket } from "./SocketProvider";
import MeetingChatPanel from "./MeetingChatPanel";
import MeetingPollPanel from "./MeetingPollPanel";
import MeetingWhiteboard from "./MeetingWhiteboard";

type PeerInfo = {
  stream: MediaStream | null;
  streamId: string | null;
  screenStream: MediaStream | null;
  name: string;
  avatarInitials: string | null;
  handRaised: boolean;
};

type Participant = { userId: string; name: string; avatarInitials: string | null; role: string };
type WaitingUser = { userId: string; name: string; avatarInitials: string | null };
type InviteUser = { id: string; name: string; title: string | null };

const REACTIONS = ["👍", "👏", "❤️", "😂", "🙋", "🎉"];

// Public STUN only -- no TURN relay is configured, so calls work best when
// participants aren't behind a NAT/firewall that blocks direct peer
// connections (typical on the same office network). Add a TURN provider's
// credentials here for guaranteed connectivity across any network.
const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

// A real (not simulated) peer-to-peer video call: each browser opens a
// direct WebRTC connection to every other participant ("mesh"). Signaling
// (offer/answer/ICE, plus the lighter extras -- reactions, raised hands)
// is relayed through polling of MeetingSignal rows rather than a
// websocket server, so this works inside plain Next.js API routes. Mesh
// topology means every participant uploads N-1 video streams, so this is
// built for team-sized meetings, not stadium-sized ones.
export default function MeetingRoom({
  meetingId,
  roomCode,
  title,
  currentUserId,
  currentUserName,
  currentUserInitials,
  inviteUsers = [],
  isHost = false,
  joinPassword = "",
  parentRoomCode = null,
}: {
  meetingId: string;
  roomCode: string;
  title?: string | null;
  currentUserId: string;
  currentUserName: string;
  currentUserInitials: string;
  inviteUsers?: InviteUser[];
  isHost?: boolean;
  joinPassword?: string;
  parentRoomCode?: string | null;
}) {
  const router = useRouter();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  // Tracked explicitly (rather than guessed from RTCRtpSender.getSenders()
  // by kind/label) so switching mic/camera devices always replaces the
  // right sender even after a screen-share track -- which is also
  // "video" kind -- has been added to the same connection.
  const cameraSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const micSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const namesRef = useRef<Map<string, { name: string; avatarInitials: string | null }>>(new Map());
  const latestSignalRef = useRef<string | null>(null);
  const leavingRef = useRef(false);
  const lowBandwidthRef = useRef(false);
  // Stored in refs (not plain locals inside the effect) so moderation /
  // waiting-room code paths -- triggered from control signals or button
  // clicks, not just the mount effect -- can stop them too.
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const waitPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [peers, setPeers] = useState<Record<string, PeerInfo>>({});
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [status, setStatus] = useState<"connecting" | "ready" | "error">("connecting");
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "speaker">("grid");
  const [speakerId, setSpeakerId] = useState<string | null>(null); // null = local tile is the speaker
  const [handRaised, setHandRaised] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [showDevices, setShowDevices] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [selectedMic, setSelectedMic] = useState("");
  const [selectedCam, setSelectedCam] = useState("");
  const [selectedSpeaker, setSelectedSpeaker] = useState("");
  const [floatingReactions, setFloatingReactions] = useState<{ id: string; emoji: string; peerId: string }[]>([]);

  // --- Host controls / waiting room --------------------------------------
  const [myRole, setMyRole] = useState<"host" | "cohost" | "participant">(isHost ? "host" : "participant");
  const [locked, setLocked] = useState(false);
  const [waitingForAdmission, setWaitingForAdmission] = useState(false);
  const [forceExitReason, setForceExitReason] = useState<string | null>(null);
  const [forceExitTarget, setForceExitTarget] = useState<string | null>(null);
  const [showParticipants, setShowParticipants] = useState(false);
  const [roster, setRoster] = useState<Participant[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingUser[]>([]);
  const canModerate = myRole === "host" || myRole === "cohost";
  const socket = useSocket();

  // --- Side panel (chat / polls / whiteboard / breakout) -----------------
  const [activePanel, setActivePanel] = useState<"chat" | "polls" | "whiteboard" | "breakout" | null>(null);
  const [breakoutRooms, setBreakoutRooms] = useState<{ id: string; roomCode: string; title: string | null; participantCount: number }[]>([]);
  const [breakoutInvite, setBreakoutInvite] = useState<{ roomCode: string; title: string } | null>(null);
  const [breakoutCount, setBreakoutCount] = useState(2);

  // Join/leave the meeting's Socket.io room -- carries chat, polls, and
  // whiteboard strokes; WebRTC's own offer/answer/ICE signaling stays on
  // the separate MeetingSignal polling table (see server.ts).
  useEffect(() => {
    if (!socket) return;
    socket.emit("meeting:join", meetingId);
    return () => {
      socket.emit("meeting:leave", meetingId);
    };
  }, [socket, meetingId]);

  function updatePeer(peerId: string, patch: Partial<PeerInfo>) {
    setPeers((prev) => {
      const existing = prev[peerId] ?? {
        stream: null,
        streamId: null,
        screenStream: null,
        name: namesRef.current.get(peerId)?.name ?? "Participant",
        avatarInitials: namesRef.current.get(peerId)?.avatarInitials ?? null,
        handRaised: false,
      };
      return { ...prev, [peerId]: { ...existing, ...patch } };
    });
  }

  function getOrCreatePeerConnection(peerId: string) {
    let pc = peerConnectionsRef.current.get(peerId);
    if (pc) return pc;

    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peerConnectionsRef.current.set(peerId, pc);

    localStreamRef.current?.getTracks().forEach((track) => {
      const sender = pc!.addTrack(track, localStreamRef.current!);
      if (track.kind === "video") cameraSendersRef.current.set(peerId, sender);
      else micSendersRef.current.set(peerId, sender);
    });
    // If I'm already screen-sharing when a new peer joins, they should
    // get that track from the start too.
    screenStreamRef.current?.getTracks().forEach((track) => {
      pc!.addTrack(track, screenStreamRef.current!);
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal("ice", peerId, event.candidate.toJSON());
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      const meta = namesRef.current.get(peerId);
      const existing = peers[peerId];
      const isNewStream = existing?.stream && existing.streamId !== stream.id;

      event.track.onended = () => {
        // The remote side stopped this particular track (commonly: they
        // clicked the browser's native "Stop sharing" button) -- if it
        // was their screen-share stream, drop just that tile.
        setPeers((prev) => {
          const p = prev[peerId];
          if (!p || !p.screenStream || p.screenStream.id !== stream.id) return prev;
          return { ...prev, [peerId]: { ...p, screenStream: null } };
        });
      };

      if (isNewStream || (existing?.screenStream && existing.screenStream.id === stream.id)) {
        updatePeer(peerId, { screenStream: stream, name: meta?.name ?? "Participant", avatarInitials: meta?.avatarInitials ?? null });
      } else {
        updatePeer(peerId, { stream, streamId: stream.id, name: meta?.name ?? "Participant", avatarInitials: meta?.avatarInitials ?? null });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc && (pc.connectionState === "failed" || pc.connectionState === "closed")) {
        closePeer(peerId);
      }
    };

    return pc;
  }

  function closePeer(peerId: string) {
    const pc = peerConnectionsRef.current.get(peerId);
    pc?.close();
    peerConnectionsRef.current.delete(peerId);
    pendingCandidatesRef.current.delete(peerId);
    cameraSendersRef.current.delete(peerId);
    micSendersRef.current.delete(peerId);
    setPeers((prev) => {
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }

  async function sendSignal(type: string, targetId: string | null, payload: unknown) {
    await fetch(`/api/meetings/${meetingId}/signal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, targetId, payload }),
    }).catch(() => {});
  }

  async function offerTo(peerId: string) {
    const pc = getOrCreatePeerConnection(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await sendSignal("offer", peerId, offer);
  }

  // Renegotiate with everyone -- used after adding/removing the screen
  // share track, since that changes what tracks are on the connection.
  async function renegotiateAll() {
    for (const peerId of peerConnectionsRef.current.keys()) {
      await offerTo(peerId).catch(() => {});
    }
  }

  async function handleSignal(signal: { senderId: string; type: string; payload: any; createdAt: string }) {
    const { senderId, type, payload } = signal;

    if (type === "join") {
      namesRef.current.set(senderId, { name: payload.name, avatarInitials: payload.avatarInitials });
      return;
    }

    if (type === "leave") {
      closePeer(senderId);
      return;
    }

    if (type === "offer") {
      const pc = getOrCreatePeerConnection(senderId);
      await pc.setRemoteDescription(new RTCSessionDescription(payload));
      const queued = pendingCandidatesRef.current.get(senderId) ?? [];
      for (const c of queued) await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      pendingCandidatesRef.current.delete(senderId);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal("answer", senderId, answer);
      return;
    }

    if (type === "answer") {
      const pc = peerConnectionsRef.current.get(senderId);
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(payload));
      return;
    }

    if (type === "ice") {
      const pc = peerConnectionsRef.current.get(senderId);
      if (pc && pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
      } else {
        const queue = pendingCandidatesRef.current.get(senderId) ?? [];
        queue.push(payload);
        pendingCandidatesRef.current.set(senderId, queue);
      }
      return;
    }

    if (type === "hand-raise") {
      updatePeer(senderId, { handRaised: Boolean(payload?.raised) });
      return;
    }

    if (type === "reaction") {
      const id = `${senderId}-${Date.now()}-${Math.random()}`;
      setFloatingReactions((prev) => [...prev, { id, emoji: payload?.emoji ?? "👍", peerId: senderId }]);
      setTimeout(() => setFloatingReactions((prev) => prev.filter((r) => r.id !== id)), 2200);
      return;
    }

    if (type === "control") {
      const action = payload?.action;
      if (action === "lock") setLocked(true);
      else if (action === "unlock") setLocked(false);
      else if (action === "mute-all") {
        setMicOn(false);
        localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
      } else if (action === "cohost-changed") {
        if (payload?.targetUserId === currentUserId) {
          setMyRole(payload?.isCohost ? "cohost" : "participant");
        }
      } else if (action === "stop-screen-share") {
        // Always targeted (targetId = the one presenter), so simply
        // receiving it at all means it's meant for me.
        stopScreenShare();
      } else if (action === "removed") {
        forceExit("You were removed from this meeting by the host.");
      } else if (action === "end") {
        forceExit("The host ended this meeting for everyone.");
      } else if (action === "breakout-assign") {
        setBreakoutInvite({ roomCode: payload?.roomCode, title: payload?.title ?? "a breakout room" });
      } else if (action === "recall") {
        // Only meaningful inside a breakout room's own MeetingRoom instance
        // -- the host closed all breakout rooms, so head back to the
        // parent meeting automatically.
        forceExit("The host ended breakout rooms.", payload?.parentRoomCode ?? null);
      }
      return;
    }
  }

  useEffect(() => {
    let cancelled = false;

    // Fetches the current roster and starts offering peer connections +
    // polling for signals -- shared by "admitted straight away" and "was
    // waiting, just got admitted" since both end up in the same live state.
    async function beginLiveSession() {
      const res = await fetch(`/api/meetings/${meetingId}/participants`);
      const existing: Participant[] = res.ok ? await res.json() : [];
      for (const p of existing) {
        if (p.userId === currentUserId) continue;
        namesRef.current.set(p.userId, { name: p.name, avatarInitials: p.avatarInitials });
        await offerTo(p.userId);
      }

      setStatus("ready");

      pollIntervalRef.current = setInterval(async () => {
        const since = latestSignalRef.current;
        const url = `/api/meetings/${meetingId}/signals${
          since ? `?since=${encodeURIComponent(since)}` : ""
        }`;
        const r = await fetch(url).catch(() => null);
        if (!r || !r.ok) return;
        const signals = await r.json();
        for (const s of signals) {
          await handleSignal(s);
          latestSignalRef.current = s.createdAt;
        }
      }, 1500);
    }

    async function checkMyStatus() {
      const r = await fetch(`/api/meetings/${meetingId}/participants/me`);
      return r.ok
        ? ((await r.json()) as { status: string | null; role: string; locked: boolean; endedAt: string | null })
        : { status: null, role: "participant", locked: false, endedAt: null };
    }

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        navigator.mediaDevices
          .enumerateDevices()
          .then((devices) => {
            setMics(devices.filter((d) => d.kind === "audioinput"));
            setCams(devices.filter((d) => d.kind === "videoinput"));
            setSpeakers(devices.filter((d) => d.kind === "audiooutput"));
          })
          .catch(() => {});

        const joinRes = await fetch(`/api/meetings/${meetingId}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: joinPassword }),
        });
        if (cancelled) return;
        if (!joinRes.ok) {
          const data = await joinRes.json().catch(() => ({}));
          setStatus("error");
          setErrorMsg(data.error || "Couldn't join this meeting.");
          return;
        }
        const joinData = await joinRes.json();

        if (joinData.status === "waiting") {
          setWaitingForAdmission(true);
          const poll = async () => {
            const me = await checkMyStatus();
            if (cancelled) return;
            if (me.status === "admitted") {
              if (waitPollRef.current) clearInterval(waitPollRef.current);
              setWaitingForAdmission(false);
              setMyRole(me.role as "host" | "cohost" | "participant");
              setLocked(me.locked);
              await beginLiveSession();
            } else if (me.status === "removed" || me.endedAt) {
              if (waitPollRef.current) clearInterval(waitPollRef.current);
              setStatus("error");
              setErrorMsg(me.endedAt ? "This meeting has ended." : "The host didn't admit you to this meeting.");
            }
          };
          waitPollRef.current = setInterval(poll, 2500);
          poll();
          return;
        }

        const me = await checkMyStatus();
        if (cancelled) return;
        setMyRole(me.role as "host" | "cohost" | "participant");
        setLocked(me.locked);
        await beginLiveSession();
      } catch (err: any) {
        setStatus("error");
        setErrorMsg(
          err?.name === "NotAllowedError"
            ? "Camera/microphone access was blocked -- allow access in your browser and reload."
            : "Couldn't start the call. Check that a camera and microphone are available."
        );
      }
    }

    start();

    return () => {
      cancelled = true;
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (waitPollRef.current) clearInterval(waitPollRef.current);
      peerConnectionsRef.current.forEach((pc) => pc.close());
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (!leavingRef.current) {
        fetch(`/api/meetings/${meetingId}/leave`, { method: "POST" }).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetingId]);

  // The waiting-room screen and the main room UI use two different <video>
  // DOM nodes (only one branch is mounted at a time), so the stream has to
  // be reattached to whichever one is currently in the tree.
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [waitingForAdmission]);

  useEffect(() => {
    if (!showParticipants) return;
    refreshRoster();
    const t = setInterval(refreshRoster, 3000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showParticipants, canModerate]);

  useEffect(() => {
    if (activePanel !== "breakout" || myRole !== "host") return;
    refreshBreakoutRooms();
    const t = setInterval(refreshBreakoutRooms, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePanel, myRole]);

  async function leaveCall() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (waitPollRef.current) clearInterval(waitPollRef.current);
    peerConnectionsRef.current.forEach((pc) => pc.close());
    peerConnectionsRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    await fetch(`/api/meetings/${meetingId}/leave`, { method: "POST" }).catch(() => {});
    router.push("/meetings");
  }

  // Leaves this breakout room and heads back to the parent meeting, rather
  // than all the way out to the meetings list.
  async function returnToMainRoom() {
    if (leavingRef.current || !parentRoomCode) return;
    leavingRef.current = true;
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (waitPollRef.current) clearInterval(waitPollRef.current);
    peerConnectionsRef.current.forEach((pc) => pc.close());
    peerConnectionsRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    await fetch(`/api/meetings/${meetingId}/leave`, { method: "POST" }).catch(() => {});
    router.push(`/meetings/${parentRoomCode}`);
  }

  // A host action ("removed", or "end meeting for everyone") forced me out
  // -- tear down the call the same way leaveCall does, but show a takeover
  // screen explaining why instead of silently redirecting.
  async function forceExit(reason: string, redirectRoomCode?: string | null) {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setForceExitReason(reason);
    setForceExitTarget(redirectRoomCode ?? null);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (waitPollRef.current) clearInterval(waitPollRef.current);
    peerConnectionsRef.current.forEach((pc) => pc.close());
    peerConnectionsRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    await fetch(`/api/meetings/${meetingId}/leave`, { method: "POST" }).catch(() => {});
  }

  // --- Breakout rooms (host only to manage; anyone can be assigned) -----
  async function refreshBreakoutRooms() {
    const r = await fetch(`/api/meetings/${meetingId}/breakout`);
    if (r.ok) setBreakoutRooms(await r.json());
  }

  async function createBreakoutRooms() {
    const r = await fetch(`/api/meetings/${meetingId}/breakout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count: breakoutCount }),
    });
    if (r.ok) setBreakoutRooms(await r.json());
  }

  async function closeBreakoutRooms() {
    await fetch(`/api/meetings/${meetingId}/breakout/close`, { method: "POST" }).catch(() => {});
    setBreakoutRooms([]);
  }

  function joinBreakoutInvite() {
    if (!breakoutInvite) return;
    router.push(`/meetings/${breakoutInvite.roomCode}`);
  }

  // --- Host / co-host moderation ------------------------------------------
  async function hostAction(action: string, targetUserId?: string) {
    await fetch(`/api/meetings/${meetingId}/host-action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, targetUserId }),
    }).catch(() => {});
  }

  async function toggleLock() {
    // The lock/unlock control signal is broadcast to everyone *except* the
    // sender, so the host has to update their own banner directly.
    const next = !locked;
    setLocked(next);
    await hostAction(next ? "lock" : "unlock");
  }

  async function muteAll() {
    await hostAction("mute-all");
  }

  async function endForAll() {
    if (!window.confirm("End this meeting for everyone?")) return;
    await hostAction("end");
    await forceExit("You ended this meeting for everyone.");
  }

  async function refreshRoster() {
    const r = await fetch(`/api/meetings/${meetingId}/participants`);
    if (r.ok) setRoster(await r.json());
    if (canModerate) {
      const w = await fetch(`/api/meetings/${meetingId}/waiting`);
      if (w.ok) setWaitingList(await w.json());
    }
  }

  async function admitParticipant(userId: string) {
    await hostAction("admit", userId);
    setWaitingList((prev) => prev.filter((w) => w.userId !== userId));
    refreshRoster();
  }

  async function removeParticipant(userId: string) {
    if (!window.confirm("Remove this person from the meeting?")) return;
    await hostAction("remove", userId);
    setRoster((prev) => prev.filter((p) => p.userId !== userId));
  }

  async function assignCohost(userId: string) {
    await hostAction("assign-cohost", userId);
    setRoster((prev) => prev.map((p) => (p.userId === userId ? { ...p, role: "cohost" } : p)));
  }

  async function revokeCohost(userId: string) {
    await hostAction("revoke-cohost", userId);
    setRoster((prev) => prev.map((p) => (p.userId === userId ? { ...p, role: "participant" } : p)));
  }

  function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
  }

  function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
  }

  function copyLink() {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  // --- Screen sharing -----------------------------------------------
  async function startScreenShare() {
    try {
      const display = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: true });
      screenStreamRef.current = display;
      if (screenVideoRef.current) screenVideoRef.current.srcObject = display;
      setSharingScreen(true);

      for (const pc of peerConnectionsRef.current.values()) {
        display.getTracks().forEach((track: MediaStreamTrack) => pc.addTrack(track, display));
      }
      await renegotiateAll();

      // Fires when the user clicks the browser's own "Stop sharing" bar
      // instead of our button.
      display.getVideoTracks()[0].onended = () => stopScreenShare();
    } catch {
      // User cancelled the picker, or the browser doesn't support it --
      // nothing to clean up either way.
    }
  }

  async function stopScreenShare() {
    const display = screenStreamRef.current;
    if (!display) return;
    for (const pc of peerConnectionsRef.current.values()) {
      pc.getSenders()
        .filter((s) => s.track && display.getTracks().some((t) => t.id === s.track!.id))
        .forEach((s) => pc.removeTrack(s));
    }
    display.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setSharingScreen(false);
    await renegotiateAll();
  }

  // --- Devices ---------------------------------------------------------
  async function switchMic(deviceId: string) {
    setSelectedMic(deviceId);
    const newStream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const newTrack = newStream.getAudioTracks()[0];
    const oldTrack = localStreamRef.current?.getAudioTracks()[0];
    if (oldTrack) {
      oldTrack.stop();
      localStreamRef.current?.removeTrack(oldTrack);
    }
    localStreamRef.current?.addTrack(newTrack);
    newTrack.enabled = micOn;
    for (const sender of micSendersRef.current.values()) {
      sender.replaceTrack(newTrack);
    }
  }

  async function switchCamera(deviceId: string) {
    setSelectedCam(deviceId);
    const newStream = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: { exact: deviceId }, ...(lowBandwidth ? { width: 320, height: 240 } : {}) },
    });
    const newTrack = newStream.getVideoTracks()[0];
    const oldTrack = localStreamRef.current?.getVideoTracks()[0];
    if (oldTrack) {
      oldTrack.stop();
      localStreamRef.current?.removeTrack(oldTrack);
    }
    localStreamRef.current?.addTrack(newTrack);
    newTrack.enabled = camOn;
    if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    for (const sender of cameraSendersRef.current.values()) {
      sender.replaceTrack(newTrack);
    }
  }

  function switchSpeaker(deviceId: string) {
    setSelectedSpeaker(deviceId);
    const setSink = (el: HTMLVideoElement | null) => {
      (el as any)?.setSinkId?.(deviceId).catch(() => {});
    };
    setSink(localVideoRef.current);
    document.querySelectorAll<HTMLVideoElement>("video[data-remote-tile]").forEach(setSink);
  }

  // --- Low bandwidth mode -----------------------------------------------
  async function toggleLowBandwidth() {
    const next = !lowBandwidth;
    setLowBandwidth(next);
    lowBandwidthRef.current = next;
    for (const pc of peerConnectionsRef.current.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind !== "video") continue;
        const params = sender.getParameters();
        if (!params.encodings) params.encodings = [{}];
        params.encodings[0].maxBitrate = next ? 150_000 : undefined;
        await sender.setParameters(params).catch(() => {});
      }
    }
  }

  // --- Fullscreen / PiP --------------------------------------------------
  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      gridRef.current?.requestFullscreen().catch(() => {});
    }
  }

  async function togglePiP() {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (localVideoRef.current) {
        await (localVideoRef.current as any).requestPictureInPicture();
      }
    } catch {
      // PiP unsupported in this browser -- nothing to do.
    }
  }

  // --- Raise hand / reactions --------------------------------------------
  function toggleHandRaise() {
    const next = !handRaised;
    setHandRaised(next);
    sendSignal("hand-raise", null, { raised: next });
  }

  function sendReaction(emoji: string) {
    setShowReactions(false);
    sendSignal("reaction", null, { emoji });
    const id = `me-${Date.now()}`;
    setFloatingReactions((prev) => [...prev, { id, emoji, peerId: "me" }]);
    setTimeout(() => setFloatingReactions((prev) => prev.filter((r) => r.id !== id)), 2200);
  }

  if (forceExitReason) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)] text-center gap-3">
        <p className="text-lg font-semibold">{forceExitReason}</p>
        <button
          onClick={() => router.push(forceExitTarget ? `/meetings/${forceExitTarget}` : "/meetings")}
          className="px-5 h-11 rounded-full bg-accent text-white text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          {forceExitTarget ? "Return to main meeting" : "Back to meetings"}
        </button>
      </div>
    );
  }

  if (waitingForAdmission) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)] text-center gap-4">
        <div className="w-40 h-40 rounded-2xl overflow-hidden bg-gray-900">
          <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
        </div>
        <p className="text-base font-semibold">Waiting for the host to let you in...</p>
        <p className="text-sm text-gray-400">You'll join automatically once you're admitted.</p>
        <button
          onClick={leaveCall}
          className="px-5 h-11 rounded-full border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
      </div>
    );
  }

  const peerIds = Object.keys(peers);
  const tileCount = 1 + peerIds.length;
  const gridCols = tileCount <= 1 ? "grid-cols-1" : tileCount <= 4 ? "grid-cols-2" : "grid-cols-3";
  const anyScreenShare = sharingScreen || peerIds.some((id) => peers[id].screenStream);

  return (
    <div className="flex flex-col h-[calc(100vh-100px)]">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <p className="text-sm font-semibold">Room {roomCode}</p>
          <p className="text-xs text-gray-400">
            {tileCount} {tileCount === 1 ? "person" : "people"} in the call
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex bg-gray-100 rounded-full p-0.5 text-xs">
            <button
              onClick={() => setViewMode("grid")}
              className={`px-2.5 py-1 rounded-full ${viewMode === "grid" ? "bg-white shadow-sm" : "text-gray-500"}`}
            >
              Grid
            </button>
            <button
              onClick={() => setViewMode("speaker")}
              className={`px-2.5 py-1 rounded-full ${viewMode === "speaker" ? "bg-white shadow-sm" : "text-gray-500"}`}
            >
              Speaker
            </button>
          </div>
          <button
            onClick={() => setShowDevices((s) => !s)}
            className="text-xs text-gray-600 border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
          >
            ⚙ Devices
          </button>
          <button
            onClick={copyLink}
            className="text-xs text-accent border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
          >
            {copied ? "Link copied" : "Copy invite link"}
          </button>
          <InviteToMeetingButton
            users={inviteUsers}
            roomCode={roomCode}
            meetingLabel={title || `Meeting ${roomCode}`}
          />
          {parentRoomCode && (
            <button
              onClick={returnToMainRoom}
              className="text-xs text-accent border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
            >
              ← Main room
            </button>
          )}
          <button
            onClick={() => setActivePanel((p) => (p === "chat" ? null : "chat"))}
            className={`text-xs border rounded-full px-3 py-1.5 transition-colors ${
              activePanel === "chat" ? "bg-accent border-accent text-white" : "text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            💬 Chat
          </button>
          <button
            onClick={() => setActivePanel((p) => (p === "polls" ? null : "polls"))}
            className={`text-xs border rounded-full px-3 py-1.5 transition-colors ${
              activePanel === "polls" ? "bg-accent border-accent text-white" : "text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            📊 Polls
          </button>
          <button
            onClick={() => setActivePanel((p) => (p === "whiteboard" ? null : "whiteboard"))}
            className={`text-xs border rounded-full px-3 py-1.5 transition-colors ${
              activePanel === "whiteboard" ? "bg-accent border-accent text-white" : "text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            📋 Whiteboard
          </button>
          {myRole === "host" && (
            <button
              onClick={() => setActivePanel((p) => (p === "breakout" ? null : "breakout"))}
              className={`text-xs border rounded-full px-3 py-1.5 transition-colors ${
                activePanel === "breakout" ? "bg-accent border-accent text-white" : "text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
            >
              🧩 Breakout
            </button>
          )}
          <button
            onClick={() => setShowParticipants((s) => !s)}
            className="text-xs text-gray-600 border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
          >
            👥 Participants
          </button>
          {myRole === "host" && (
            <button
              onClick={toggleLock}
              className={`text-xs border rounded-full px-3 py-1.5 transition-colors ${
                locked ? "bg-amber-500 border-amber-500 text-white" : "text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {locked ? "🔒 Locked" : "🔓 Lock meeting"}
            </button>
          )}
          {canModerate && (
            <button
              onClick={muteAll}
              className="text-xs text-gray-600 border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
            >
              🔇 Mute all
            </button>
          )}
          {myRole === "host" && (
            <button
              onClick={endForAll}
              className="text-xs text-red-600 border border-red-200 rounded-full px-3 py-1.5 hover:bg-red-50 transition-colors"
            >
              End for everyone
            </button>
          )}
        </div>
      </div>

      {showDevices && (
        <div className="bg-white border border-gray-200 rounded-xl p-3 mb-3 flex gap-3 flex-wrap text-xs">
          <label className="flex flex-col gap-1">
            Microphone
            <select value={selectedMic} onChange={(e) => switchMic(e.target.value)} className="border border-gray-200 rounded-md px-2 py-1.5 bg-white">
              <option value="">Default</option>
              {mics.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || "Microphone"}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Camera
            <select value={selectedCam} onChange={(e) => switchCamera(e.target.value)} className="border border-gray-200 rounded-md px-2 py-1.5 bg-white">
              <option value="">Default</option>
              {cams.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || "Camera"}
                </option>
              ))}
            </select>
          </label>
          {speakers.length > 0 && (
            <label className="flex flex-col gap-1">
              Speaker
              <select value={selectedSpeaker} onChange={(e) => switchSpeaker(e.target.value)} className="border border-gray-200 rounded-md px-2 py-1.5 bg-white">
                <option value="">Default</option>
                {speakers.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || "Speaker"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex items-center gap-1.5 self-end pb-1.5">
            <input type="checkbox" checked={lowBandwidth} onChange={toggleLowBandwidth} className="rounded" />
            Low bandwidth mode
          </label>
        </div>
      )}

      {showParticipants && (
        <div className="bg-white border border-gray-200 rounded-xl p-3 mb-3 text-xs max-h-64 overflow-y-auto">
          {canModerate && waitingList.length > 0 && (
            <div className="mb-3">
              <p className="font-semibold text-gray-500 mb-1.5">Waiting room ({waitingList.length})</p>
              {waitingList.map((w) => (
                <div key={w.userId} className="flex items-center justify-between py-1">
                  <span>{w.name}</span>
                  <button onClick={() => admitParticipant(w.userId)} className="text-accent font-semibold hover:underline">
                    Admit
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="font-semibold text-gray-500 mb-1.5">In the meeting ({roster.length})</p>
          {roster.map((p) => (
            <div key={p.userId} className="flex items-center justify-between py-1">
              <span>
                {p.name}
                {p.role !== "participant" && (
                  <span className="ml-1.5 text-[10px] uppercase tracking-wide text-accent">{p.role}</span>
                )}
              </span>
              {p.userId !== currentUserId && (myRole === "host" || canModerate) && (
                <div className="flex items-center gap-2">
                  {myRole === "host" &&
                    (p.role === "cohost" ? (
                      <button onClick={() => revokeCohost(p.userId)} className="text-gray-500 hover:underline">
                        Revoke co-host
                      </button>
                    ) : (
                      <button onClick={() => assignCohost(p.userId)} className="text-gray-500 hover:underline">
                        Make co-host
                      </button>
                    ))}
                  <button onClick={() => removeParticipant(p.userId)} className="text-red-600 hover:underline">
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {breakoutInvite && (
        <div className="flex items-center justify-between bg-accent/10 border border-accent/30 rounded-xl px-4 py-2.5 mb-3 text-sm">
          <span>You've been assigned to <strong>{breakoutInvite.title}</strong>.</span>
          <div className="flex items-center gap-2">
            <button onClick={joinBreakoutInvite} className="text-accent font-semibold hover:underline">
              Join
            </button>
            <button onClick={() => setBreakoutInvite(null)} className="text-gray-400 hover:underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {activePanel === "chat" && (
        <MeetingChatPanel meetingId={meetingId} currentUserId={currentUserId} canModerate={canModerate} />
      )}
      {activePanel === "polls" && (
        <MeetingPollPanel meetingId={meetingId} canModerate={canModerate} />
      )}
      {activePanel === "whiteboard" && <MeetingWhiteboard meetingId={meetingId} />}
      {activePanel === "breakout" && myRole === "host" && (
        <div className="bg-white border border-gray-200 rounded-xl p-3 mb-3 text-xs">
          <div className="flex items-center gap-2 mb-3">
            <label className="flex items-center gap-1.5">
              Rooms
              <input
                type="number"
                min={1}
                max={20}
                value={breakoutCount}
                onChange={(e) => setBreakoutCount(Number(e.target.value) || 2)}
                className="w-14 border border-gray-200 rounded-md px-2 py-1"
              />
            </label>
            <button
              onClick={createBreakoutRooms}
              className="text-accent font-semibold border border-accent/30 rounded-full px-3 py-1.5 hover:bg-accent/5"
            >
              Create rooms
            </button>
            {breakoutRooms.length > 0 && (
              <button
                onClick={closeBreakoutRooms}
                className="text-red-600 font-semibold border border-red-200 rounded-full px-3 py-1.5 hover:bg-red-50"
              >
                Close all rooms
              </button>
            )}
          </div>
          {breakoutRooms.length === 0 ? (
            <p className="text-gray-400">
              Everyone currently admitted (except you) will be split round-robin across the rooms you create.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {breakoutRooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between">
                  <span>
                    {r.title} <span className="text-gray-400">· {r.participantCount} in room</span>
                  </span>
                  <button onClick={() => router.push(`/meetings/${r.roomCode}`)} className="text-accent hover:underline">
                    Visit
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {locked && (
        <p className="text-xs text-amber-600 mb-2">🔒 This meeting is locked -- no new participants can join.</p>
      )}
      {status === "error" && <p className="text-sm text-red-600 mb-3">{errorMsg}</p>}
      {status === "connecting" && (
        <p className="text-sm text-gray-400 mb-3">Requesting camera and microphone access...</p>
      )}

      <div ref={gridRef} className="flex-1 min-h-0 flex flex-col gap-2 bg-black/0">
        {anyScreenShare && viewMode === "speaker" && (
          <div className="relative bg-gray-900 rounded-2xl overflow-hidden flex items-center justify-center h-2/3">
            {sharingScreen ? (
              <video ref={screenVideoRef} autoPlay playsInline className="w-full h-full object-contain" />
            ) : (
              (() => {
                const presenter = peerIds.find((id) => peers[id].screenStream);
                return presenter ? <ScreenTile stream={peers[presenter].screenStream!} name={peers[presenter].name} /> : null;
              })()
            )}
          </div>
        )}

        <div className={`flex-1 min-h-0 grid ${viewMode === "grid" ? gridCols : "grid-cols-4"} gap-2 auto-rows-fr`}>
          <div className="relative bg-gray-900 rounded-2xl overflow-hidden flex items-center justify-center">
            <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            {!camOn && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                <div className="w-14 h-14 rounded-full bg-gray-700 flex items-center justify-center text-white text-lg font-semibold">
                  {currentUserInitials}
                </div>
              </div>
            )}
            {handRaised && <span className="absolute top-2 right-2 text-lg">✋</span>}
            <span className="absolute bottom-2 left-2 text-xs bg-black/50 text-white px-2 py-0.5 rounded-full">
              {currentUserName} (you){!micOn && " 🔇"}
            </span>
            <ReactionOverlay reactions={floatingReactions.filter((r) => r.peerId === "me")} />
          </div>
          {peerIds.map((peerId) => (
            <RemoteTile key={peerId} info={peers[peerId]} reactions={floatingReactions.filter((r) => r.peerId === peerId)} />
          ))}
          {anyScreenShare && !sharingScreen && viewMode === "grid" && (() => {
            const presenter = peerIds.find((id) => peers[id].screenStream);
            return presenter ? <ScreenTile stream={peers[presenter].screenStream!} name={peers[presenter].name} /> : null;
          })()}
          {anyScreenShare && sharingScreen && viewMode === "grid" && (
            <div className="relative bg-gray-900 rounded-2xl overflow-hidden flex items-center justify-center">
              <video ref={screenVideoRef} autoPlay playsInline className="w-full h-full object-contain" />
              <span className="absolute bottom-2 left-2 text-xs bg-black/50 text-white px-2 py-0.5 rounded-full">
                Your screen
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="relative flex items-center justify-center gap-2 py-4 flex-wrap">
        <button
          onClick={toggleMic}
          aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
          className={`px-4 h-11 rounded-full flex items-center justify-center border text-sm font-medium transition-colors ${
            micOn ? "border-gray-200 text-gray-700 hover:bg-gray-50" : "bg-red-600 border-red-600 text-white"
          }`}
        >
          {micOn ? "Mute" : "Unmute"}
        </button>
        <button
          onClick={toggleCam}
          aria-label={camOn ? "Turn camera off" : "Turn camera on"}
          className={`px-4 h-11 rounded-full flex items-center justify-center border text-sm font-medium transition-colors ${
            camOn ? "border-gray-200 text-gray-700 hover:bg-gray-50" : "bg-red-600 border-red-600 text-white"
          }`}
        >
          {camOn ? "Stop Video" : "Start Video"}
        </button>
        <button
          onClick={sharingScreen ? stopScreenShare : startScreenShare}
          aria-label="Share screen"
          className={`px-4 h-11 rounded-full flex items-center justify-center border text-sm font-medium transition-colors ${
            sharingScreen ? "bg-accent border-accent text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50"
          }`}
        >
          {sharingScreen ? "Stop Sharing" : "Share Screen"}
        </button>
        <button
          onClick={toggleHandRaise}
          aria-label="Raise hand"
          className={`px-4 h-11 rounded-full flex items-center justify-center border text-sm font-medium transition-colors ${
            handRaised ? "bg-amber-500 border-amber-500 text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50"
          }`}
        >
          {handRaised ? "Lower Hand" : "Raise Hand"}
        </button>
        <div className="relative">
          <button
            onClick={() => setShowReactions((s) => !s)}
            aria-label="Reactions"
            className="px-4 h-11 rounded-full flex items-center justify-center border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            React
          </button>
          {showReactions && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-white border border-gray-200 rounded-full shadow-md px-2 py-1.5 flex gap-1">
              {REACTIONS.map((emoji) => (
                <button key={emoji} onClick={() => sendReaction(emoji)} className="text-xl hover:scale-125 transition-transform">
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          onClick={toggleFullscreen}
          aria-label="Full screen"
          className="px-4 h-11 rounded-full flex items-center justify-center border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          Full Screen
        </button>
        <button
          onClick={togglePiP}
          aria-label="Picture in picture"
          className="px-4 h-11 rounded-full flex items-center justify-center border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          Mini Player
        </button>
        <button
          onClick={leaveCall}
          className="px-5 h-11 rounded-full bg-red-600 text-white text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          Leave
        </button>
      </div>
    </div>
  );
}

function ScreenTile({ stream, name }: { stream: MediaStream; name: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <div className="relative bg-gray-900 rounded-2xl overflow-hidden flex items-center justify-center col-span-full">
      <video ref={ref} autoPlay playsInline className="w-full h-full object-contain" />
      <span className="absolute bottom-2 left-2 text-xs bg-black/50 text-white px-2 py-0.5 rounded-full">
        {name} is presenting
      </span>
    </div>
  );
}

function RemoteTile({ info, reactions }: { info: PeerInfo; reactions: { id: string; emoji: string }[] }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [volume, setVolume] = useState(1);
  useEffect(() => {
    if (ref.current && info.stream) ref.current.srcObject = info.stream;
  }, [info.stream]);
  // `volume` is a DOM property, not an HTML attribute -- React won't
  // apply it just by passing it as a JSX prop on <video>, so it has to be
  // set imperatively whenever the slider changes.
  useEffect(() => {
    if (ref.current) ref.current.volume = volume;
  }, [volume]);

  return (
    <div className="relative bg-gray-900 rounded-2xl overflow-hidden flex items-center justify-center group">
      <video ref={ref} autoPlay playsInline data-remote-tile className="w-full h-full object-cover" />
      {info.handRaised && <span className="absolute top-2 right-2 text-lg">✋</span>}
      <span className="absolute bottom-2 left-2 text-xs bg-black/50 text-white px-2 py-0.5 rounded-full">
        {info.name}
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={volume}
        onChange={(e) => setVolume(Number(e.target.value))}
        className="absolute bottom-2 right-2 w-16 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label={`${info.name} volume`}
      />
      <ReactionOverlay reactions={reactions} />
    </div>
  );
}

function ReactionOverlay({ reactions }: { reactions: { id: string; emoji: string }[] }) {
  if (reactions.length === 0) return null;
  return (
    <div className="absolute inset-0 pointer-events-none flex items-end justify-center overflow-hidden">
      {reactions.map((r) => (
        <span key={r.id} className="text-3xl animate-float-up absolute bottom-8">
          {r.emoji}
        </span>
      ))}
    </div>
  );
}
