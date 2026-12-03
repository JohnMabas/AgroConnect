"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { callsApi, type CallData, type CallType } from "@/lib/api";
import {
  acceptCallViaSocket,
  endCallViaSocket,
  inviteCallViaSocket,
  rejectCallViaSocket,
  sendCallAnswerViaSocket,
  sendCallIceCandidateViaSocket,
  sendCallOfferViaSocket,
  type CallEventPayload,
  type CallIcePayload,
  type CallSdpPayload,
  type MessagingSocket,
} from "@/lib/messaging-socket";
import { useMessaging } from "@/components/messaging/messaging-provider";
import {
  fallbackIceConfig,
  logSelectedCandidateType,
  logSignalingFailure,
  toCallErrorMessage,
} from "@/lib/call-diagnostics";
import { formatCallDuration } from "@/lib/messaging";

type CallPhase = "idle" | "outgoing" | "incoming" | "connecting" | "connected" | "ended" | "error";

interface CallUiState {
  phase: CallPhase;
  call: CallData | null;
  peerName: string;
  error: string;
  muted: boolean;
  cameraOff: boolean;
  durationSeconds: number;
  facingMode: "user" | "environment";
  canSwitchCamera: boolean;
  fullscreen: boolean;
  speakerSelectionSupported: boolean;
}

interface StartCallOptions {
  conversationId: string;
  calleeUserId: string;
  callType: CallType;
  peerName: string;
}

interface CallManagerContextValue {
  state: CallUiState;
  startCall: (options: StartCallOptions) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: () => Promise<void>;
  endActiveCall: () => Promise<void>;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<void>;
  toggleFullscreen: () => Promise<void>;
}

const defaultState: CallUiState = {
  phase: "idle",
  call: null,
  peerName: "",
  error: "",
  muted: false,
  cameraOff: false,
  durationSeconds: 0,
  facingMode: "user",
  canSwitchCamera: false,
  fullscreen: false,
  speakerSelectionSupported: false,
};

const CallManagerContext = createContext<CallManagerContextValue | null>(null);

export function useCallManager(): CallManagerContextValue {
  const value = useContext(CallManagerContext);
  if (!value) throw new Error("useCallManager must be used inside CallManagerProvider.");
  return value;
}

interface Props {
  token: string | null;
  userId: string | null;
  children: React.ReactNode;
}

export function CallManagerProvider({ token, userId, children }: Props) {
  const { socket } = useMessaging();
  const [state, setState] = useState<CallUiState>(() => ({
    ...defaultState,
    speakerSelectionSupported:
      typeof document !== "undefined" &&
      typeof HTMLMediaElement !== "undefined" &&
      "setSinkId" in HTMLMediaElement.prototype,
  }));
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const stateRef = useRef(state);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const timerRef = useRef<number | null>(null);
  const iceConfigRef = useRef<RTCConfiguration | null>(null);
  const answerTimeoutRef = useRef<number | null>(null);
  const iceRestartRef = useRef(false);
  const negotiationReadyRef = useRef(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const clearAnswerTimeout = useCallback(() => {
    if (answerTimeoutRef.current) {
      window.clearTimeout(answerTimeoutRef.current);
      answerTimeoutRef.current = null;
    }
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setState((current) =>
        current.phase === "connected"
          ? { ...current, durationSeconds: current.durationSeconds + 1 }
          : current,
      );
    }, 1000);
  }, [stopTimer]);

  const cleanupMedia = useCallback(() => {
    clearAnswerTimeout();
    stopTimer();
    pendingCandidatesRef.current = [];
    iceRestartRef.current = false;
    negotiationReadyRef.current = false;
    if (peerRef.current) {
      peerRef.current.onicecandidate = null;
      peerRef.current.onicecandidateerror = null;
      peerRef.current.oniceconnectionstatechange = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.onnegotiationneeded = null;
      peerRef.current.ontrack = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((track) => track.stop());
      remoteStreamRef.current = null;
    }
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
    setLocalStream(null);
    setRemoteStream(null);
  }, [clearAnswerTimeout, stopTimer]);

  useEffect(() => () => cleanupMedia(), [cleanupMedia]);

  const getIceConfig = useCallback(async (): Promise<RTCConfiguration> => {
    if (iceConfigRef.current) return iceConfigRef.current;
    if (!token) {
      console.warn("[call] ICE config unavailable; using STUN fallback");
      return fallbackIceConfig();
    }
    try {
      const res = await callsApi.getConfig(token);
      const config: RTCConfiguration = { iceServers: res.data.iceServers as RTCIceServer[] };
      iceConfigRef.current = config;
      return config;
    } catch (error) {
      logSignalingFailure("call:config", error);
      console.warn("[call] ICE config unavailable; using STUN fallback");
      return fallbackIceConfig();
    }
  }, [token]);

  const ensurePeer = useCallback(
    async (socketConn: MessagingSocket, call: CallData) => {
      if (peerRef.current) return peerRef.current;
      const config = await getIceConfig();
      const pc = new RTCPeerConnection(config);
      peerRef.current = pc;
      iceRestartRef.current = false;
      negotiationReadyRef.current = false;
      let handlingFailure = false;

      const handleConnectionFailure = () => {
        const current = stateRef.current;
        if (current.call?.id !== call.id || handlingFailure) return;
        handlingFailure = true;

        if (!iceRestartRef.current) {
          iceRestartRef.current = true;
          console.warn(`[call] ICE failed; restarting call=${call.id}`);
          try {
            pc.restartIce();
          } catch (error) {
            logSignalingFailure("ice-restart", error);
          }
          setState((stateNow) =>
            stateNow.call?.id === call.id
              ? { ...stateNow, error: "Connection interrupted. Reconnecting…" }
              : stateNow,
          );
          window.setTimeout(() => {
            handlingFailure = false;
          }, 5000);
          return;
        }

        handlingFailure = false;
        console.error(`[call] connection failed after ICE restart call=${call.id}`);
        setState((stateNow) =>
          stateNow.call?.id === call.id
            ? {
                ...stateNow,
                phase: "error",
                error: "Connection failed after retry. Check your network and try again.",
              }
            : stateNow,
        );
      };

      const remote = new MediaStream();
      remoteStreamRef.current = remote;
      setRemoteStream(remote);

      pc.ontrack = (event) => {
        const stream = event.streams[0];
        if (stream) {
          remoteStreamRef.current = stream;
          setRemoteStream(stream);
        } else {
          remote.addTrack(event.track);
          setRemoteStream(new MediaStream(remote.getTracks()));
        }
      };
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendCallIceCandidateViaSocket(socketConn, call.id, event.candidate.toJSON());
        }
      };
      pc.onicecandidateerror = (event) => {
        console.warn(
          `[call] ICE candidate error call=${call.id} code=${event.errorCode} text=${event.errorText}`,
        );
      };
      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        console.info(`[call] ICE state call=${call.id} state=${state}`);
        if (state === "connected" || state === "completed") {
          clearAnswerTimeout();
          void logSelectedCandidateType(pc, call.id);
        }
        if (state === "failed") handleConnectionFailure();
      };
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        console.info(`[call] connection state call=${call.id} state=${state}`);
        if (state === "connected") {
          setState((current) => (current.call?.id === call.id ? { ...current, phase: "connected", error: "" } : current));
          clearAnswerTimeout();
          startTimer();
        } else if (state === "failed") {
          handleConnectionFailure();
        } else if (state === "disconnected") {
          setState((current) =>
            current.call?.id === call.id && current.phase === "connected"
              ? { ...current, error: "Connection interrupted. Trying to recover…" }
              : current,
          );
        }
      };
      pc.onnegotiationneeded = () => {
        if (!negotiationReadyRef.current || call.caller_user_id !== userId) return;
        const current = stateRef.current;
        if (current.call?.id !== call.id) return;
        void (async () => {
          try {
            const offer = await pc.createOffer({
              iceRestart: iceRestartRef.current,
            });
            await pc.setLocalDescription(offer);
            const ack = await sendCallOfferViaSocket(socketConn, call.id, offer);
            if (!ack.success) logSignalingFailure("call:offer", ack.error);
          } catch (error) {
            logSignalingFailure("call:offer", error);
          }
        })();
      };
      return pc;
    },
    [clearAnswerTimeout, getIceConfig, startTimer, userId],
  );

  const getLocalStream = useCallback(async (callType: CallType): Promise<MediaStream> => {
    if (localStreamRef.current) return localStreamRef.current;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Calling is not supported in this browser.");
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === "video",
      });
    } catch (error) {
      throw new Error(
        toCallErrorMessage(error, "Could not access microphone or camera."),
      );
    }
    localStreamRef.current = stream;
    setLocalStream(stream);
    let canSwitchCamera = false;
    if (callType === "video" && navigator.mediaDevices.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        canSwitchCamera = devices.filter((d) => d.kind === "videoinput").length > 1;
      } catch {
        canSwitchCamera = false;
      }
    }
    setState((current) => ({
      ...current,
      facingMode: "user",
      canSwitchCamera,
      cameraOff: false,
    }));
    return stream;
  }, []);

  const flushPendingCandidates = useCallback(async (pc: RTCPeerConnection) => {
    const pending = pendingCandidatesRef.current.splice(0);
    for (const candidate of pending) {
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        // ignore invalid late candidates
      }
    }
  }, []);

  const finalize = useCallback(
    (message = "") => {
      cleanupMedia();
      setState((current) => ({
        ...defaultState,
        phase: message ? "error" : "ended",
        error: message,
        durationSeconds: current.durationSeconds,
        call: current.call,
        peerName: current.peerName,
        speakerSelectionSupported: current.speakerSelectionSupported,
      }));
      window.setTimeout(() => {
        setState(defaultState);
      }, 1800);
    },
    [cleanupMedia],
  );

  const startAnswerTimeout = useCallback(
    (callId: string) => {
      clearAnswerTimeout();
      answerTimeoutRef.current = window.setTimeout(() => {
        const current = stateRef.current;
        if (current.call?.id !== callId || current.phase === "connected") return;
        console.warn(`[call] no answer after 30000ms call=${callId}`);
        if (socket) void endCallViaSocket(socket, callId, "timeout");
        cleanupMedia();
        setState({
          ...defaultState,
          phase: "error",
          call: current.call,
          peerName: current.peerName,
          durationSeconds: current.durationSeconds,
          speakerSelectionSupported: current.speakerSelectionSupported,
          error: "No answer after 30 seconds. The other user may be offline or unable to answer.",
        });
      }, 30_000);
    },
    [clearAnswerTimeout, cleanupMedia, socket],
  );

  const startCall = useCallback(
    async ({ conversationId, calleeUserId, callType, peerName }: StartCallOptions) => {
      if (!socket || !token || !userId) {
        setState({ ...defaultState, phase: "error", error: "Sign in and connect to start a call." });
        return;
      }
      if (!socket.connected) {
        setState({
          ...defaultState,
          phase: "error",
          peerName,
          error: "The other user is offline or unavailable. Check your connection and try again.",
        });
        return;
      }
      if (stateRef.current.phase !== "idle") return;
      try {
        setState({ ...defaultState, phase: "outgoing", peerName });
        const stream = await getLocalStream(callType);
        const inviteAck = await inviteCallViaSocket(socket, {
          conversation_id: conversationId,
          callee_user_id: calleeUserId,
          call_type: callType,
        });
        if (!inviteAck.success) {
          logSignalingFailure("call:invite", inviteAck.error);
          throw new Error(toCallErrorMessage(inviteAck.error, "Could not start the call."));
        }
        if (!inviteAck.data?.call) {
          throw new Error("Could not start the call.");
        }
        const call = inviteAck.data.call;
        setState({ ...defaultState, phase: "outgoing", call, peerName });
        const pc = await ensurePeer(socket, call);
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const offerAck = await sendCallOfferViaSocket(socket, call.id, offer);
        if (!offerAck.success) {
          logSignalingFailure("call:offer", offerAck.error);
          throw new Error(toCallErrorMessage(offerAck.error, "Could not send call offer."));
        }
        negotiationReadyRef.current = true;
        startAnswerTimeout(call.id);
      } catch (err) {
        const call = stateRef.current.call;
        if (call && socket) {
          void endCallViaSocket(socket, call.id, "failed");
        }
        cleanupMedia();
        setState({
          ...defaultState,
          phase: "error",
          peerName,
          error: toCallErrorMessage(err, "Could not start the call."),
        });
        window.setTimeout(() => setState(defaultState), 2500);
      }
    },
    [socket, token, userId, getLocalStream, ensurePeer, cleanupMedia, startAnswerTimeout],
  );

  const acceptIncomingCall = useCallback(async () => {
    const current = stateRef.current;
    if (!socket || !current.call || current.phase !== "incoming") return;
    try {
      setState((s) => ({ ...s, phase: "connecting", error: "" }));
      const stream = await getLocalStream(current.call.call_type);
      const pc = await ensurePeer(socket, current.call);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      const ack = await acceptCallViaSocket(socket, current.call.id);
      if (!ack.success) {
        logSignalingFailure("call:accept", ack.error);
        throw new Error(toCallErrorMessage(ack.error, "Could not accept the call."));
      }
      if (!ack.data?.call) {
        throw new Error("Could not accept the call.");
      }
      const acceptedCall = ack.data.call;
      setState((s) => ({ ...s, call: acceptedCall, phase: "connecting" }));
      if (pc.remoteDescription) {
        await flushPendingCandidates(pc);
      }
      if (pc.signalingState === "have-remote-offer") {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        const answerAck = await sendCallAnswerViaSocket(socket, current.call.id, answer);
        if (!answerAck.success) {
          logSignalingFailure("call:answer", answerAck.error);
          throw new Error(toCallErrorMessage(answerAck.error, "Could not answer the call."));
        }
        negotiationReadyRef.current = true;
      }
    } catch (err) {
      const call = stateRef.current.call;
      if (call && socket) void endCallViaSocket(socket, call.id, "failed");
      cleanupMedia();
      setState({
        ...defaultState,
        phase: "error",
        error: toCallErrorMessage(err, "Could not accept the call."),
      });
      window.setTimeout(() => setState(defaultState), 2500);
    }
  }, [socket, getLocalStream, ensurePeer, flushPendingCandidates, cleanupMedia]);

  const rejectIncomingCall = useCallback(async () => {
    const current = stateRef.current;
    if (!socket || !current.call) return;
    try {
      await rejectCallViaSocket(socket, current.call.id, "rejected");
    } finally {
      cleanupMedia();
      setState(defaultState);
    }
  }, [socket, cleanupMedia]);

  const endActiveCall = useCallback(async () => {
    const current = stateRef.current;
    if (!socket || !current.call) {
      cleanupMedia();
      setState(defaultState);
      return;
    }
    try {
      await endCallViaSocket(socket, current.call.id, "hangup");
    } finally {
      finalize();
    }
  }, [socket, cleanupMedia, finalize]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getAudioTracks();
    if (tracks.length === 0) return;
    const nextMuted = !tracks[0]!.enabled ? false : true;
    tracks.forEach((t) => {
      t.enabled = !nextMuted ? true : false;
    });
    setState((current) => ({ ...current, muted: tracks.every((t) => !t.enabled) }));
  }, []);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getVideoTracks();
    if (tracks.length === 0) return;
    tracks.forEach((t) => {
      t.enabled = !t.enabled;
    });
    setState((current) => ({ ...current, cameraOff: tracks.every((t) => !t.enabled) }));
  }, []);

  const switchCamera = useCallback(async () => {
    const current = stateRef.current;
    const pc = peerRef.current;
    if (
      !pc ||
      !current.call ||
      current.call.call_type !== "video" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }

    const nextFacing: "user" | "environment" =
      current.facingMode === "user" ? "environment" : "user";
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: nextFacing } },
      });
      const nextTrack = nextStream.getVideoTracks()[0];
      if (!nextTrack) {
        nextStream.getTracks().forEach((t) => t.stop());
        return;
      }
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (!sender) {
        nextTrack.stop();
        return;
      }

      const previousStream = localStreamRef.current;
      const previousVideoTracks = previousStream?.getVideoTracks() ?? [];
      const previousEnabled = previousVideoTracks.every((t) => t.enabled)
        ? previousVideoTracks.length === 0
          ? !current.cameraOff
          : true
        : false;
      nextTrack.enabled = previousEnabled;

      await sender.replaceTrack(nextTrack);
      previousVideoTracks.forEach((t) => {
        previousStream?.removeTrack(t);
        t.stop();
      });
      if (previousStream) {
        previousStream.addTrack(nextTrack);
        localStreamRef.current = previousStream;
        setLocalStream(new MediaStream(previousStream.getTracks()));
      } else {
        localStreamRef.current = nextStream;
        setLocalStream(nextStream);
      }
      setState((s) => ({ ...s, facingMode: nextFacing }));
    } catch {
      setState((s) => ({
        ...s,
        error: "Could not switch camera on this device.",
      }));
      window.setTimeout(() => {
        setState((s) => (s.error === "Could not switch camera on this device." ? { ...s, error: "" } : s));
      }, 2500);
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;
    const element = overlayRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (element.requestFullscreen) {
        await element.requestFullscreen();
      }
    } catch {
      // fullscreen may be unsupported or blocked
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onFullscreenChange = () => {
      setState((current) => ({
        ...current,
        fullscreen: Boolean(document.fullscreenElement),
      }));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!socket || !userId) return;

    const onIncoming = (payload: CallEventPayload) => {
      const call = payload?.call;
      if (!call || call.callee_user_id !== userId) return;
      if (stateRef.current.phase !== "idle") {
        void rejectCallViaSocket(socket, call.id, "busy");
        return;
      }
      setState({
        ...defaultState,
        phase: "incoming",
        call,
        peerName: call.caller?.display_name ?? "AgroConnect user",
      });
    };

    const onAccepted = async (payload: CallEventPayload) => {
      const call = payload?.call;
      if (!call || stateRef.current.call?.id !== call.id) return;
      setState((current) => ({ ...current, call, phase: "connecting" }));
    };

    const onRejected = (payload: CallEventPayload) => {
      const call = payload?.call;
      if (!call || stateRef.current.call?.id !== call.id) return;
      clearAnswerTimeout();
      cleanupMedia();
      setState({ ...defaultState, phase: "error", error: "Call declined.", peerName: stateRef.current.peerName, call });
      window.setTimeout(() => setState(defaultState), 2000);
    };

    const onEnded = (payload: CallEventPayload) => {
      const call = payload?.call;
      if (!call || stateRef.current.call?.id !== call.id) return;
      finalize(call.status === "missed" ? "Call missed." : "");
    };

    const onFailed = (payload: { call_id?: string; message?: string }) => {
      if (payload?.call_id && stateRef.current.call?.id !== payload.call_id) return;
      clearAnswerTimeout();
      cleanupMedia();
      setState({ ...defaultState, phase: "error", error: payload?.message || "Call failed." });
      window.setTimeout(() => setState(defaultState), 2500);
    };

    const onOffer = async (payload: CallSdpPayload) => {
      const { call_id, sdp } = payload || {};
      if (!call_id || !sdp) return;
      const current = stateRef.current;
      if (current.call?.id !== call_id) return;
      try {
        const pc = await ensurePeer(socket, current.call);
        await pc.setRemoteDescription(sdp as RTCSessionDescriptionInit);
        await flushPendingCandidates(pc);
        if (current.phase === "incoming") {
          // wait for explicit accept
          return;
        }
        if (
          current.call.callee_user_id === userId &&
          pc.signalingState === "have-remote-offer"
        ) {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          const answerAck = await sendCallAnswerViaSocket(socket, call_id, answer);
          if (!answerAck.success) {
            logSignalingFailure("call:answer", answerAck.error);
          }
        }
      } catch (error) {
        logSignalingFailure("call:offer", error);
      }
    };

    const onAnswer = async (payload: CallSdpPayload) => {
      const { call_id, sdp } = payload || {};
      if (!call_id || !sdp) return;
      const current = stateRef.current;
      if (current.call?.id !== call_id) return;
      clearAnswerTimeout();
      try {
        const pc = await ensurePeer(socket, current.call);
        await pc.setRemoteDescription(sdp as RTCSessionDescriptionInit);
        await flushPendingCandidates(pc);
      } catch (error) {
        logSignalingFailure("call:answer", error);
      }
    };

    const onCandidate = async (payload: CallIcePayload) => {
      const { call_id, candidate } = payload || {};
      if (!call_id || !candidate) return;
      const current = stateRef.current;
      if (current.call?.id !== call_id) return;
      const pc = peerRef.current;
      if (!pc || !pc.remoteDescription) {
        pendingCandidatesRef.current.push(candidate as RTCIceCandidateInit);
        return;
      }
      try {
        await pc.addIceCandidate(candidate as RTCIceCandidateInit);
      } catch (error) {
        logSignalingFailure("call:ice-candidate", error);
      }
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:rejected", onRejected);
    socket.on("call:ended", onEnded);
    socket.on("call:failed", onFailed);
    socket.on("call:offer", onOffer);
    socket.on("call:answer", onAnswer);
    socket.on("call:ice-candidate", onCandidate);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:rejected", onRejected);
      socket.off("call:ended", onEnded);
      socket.off("call:failed", onFailed);
      socket.off("call:offer", onOffer);
      socket.off("call:answer", onAnswer);
      socket.off("call:ice-candidate", onCandidate);
    };
  }, [socket, userId, cleanupMedia, clearAnswerTimeout, ensurePeer, finalize, flushPendingCandidates]);

  const value = useMemo(
    () => ({
      state,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endActiveCall,
      toggleMute,
      toggleCamera,
      switchCamera,
      toggleFullscreen,
    }),
    [state, startCall, acceptIncomingCall, rejectIncomingCall, endActiveCall, toggleMute, toggleCamera, switchCamera, toggleFullscreen],
  );

  return (
    <CallManagerContext.Provider value={value}>
      {children}
      <CallOverlay
        overlayRef={overlayRef}
        state={state}
        localStream={localStream}
        remoteStream={remoteStream}
        onAccept={acceptIncomingCall}
        onReject={rejectIncomingCall}
        onEnd={endActiveCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onSwitchCamera={() => void switchCamera()}
        onToggleFullscreen={() => void toggleFullscreen()}
      />
    </CallManagerContext.Provider>
  );
}

// ─── StreamVideo ─────────────────────────────────────────────────────────────

function StreamVideo({
  stream,
  muted,
  className,
  speakerSelectionSupported,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  className?: string;
  speakerSelectionSupported?: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    const sinkEl = el as HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> };
    if (!muted && speakerSelectionSupported && typeof sinkEl.setSinkId === "function") {
      void sinkEl.setSinkId("default").catch(() => undefined);
    }
  }, [stream, muted, speakerSelectionSupported]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

// ─── Inline SVG icon helpers ──────────────────────────────────────────────────

function IconMic({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x={9} y={2} width={6} height={12} rx={3} />
      <path d="M5 10a7 7 0 0014 0" />
      <line x1={12} y1={19} x2={12} y2={22} />
      <line x1={9} y1={22} x2={15} y2={22} />
    </svg>
  );
}

function IconMicOff({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x={9} y={2} width={6} height={12} rx={3} />
      <path d="M5 10a7 7 0 0014 0" />
      <line x1={12} y1={19} x2={12} y2={22} />
      <line x1={9} y1={22} x2={15} y2={22} />
      <line x1={3} y1={3} x2={21} y2={21} />
    </svg>
  );
}

function IconCamera({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M15 10l4.553-2.07A1 1 0 0121 8.87v6.26a1 1 0 01-1.447.894L15 14" />
      <rect x={3} y={6} width={12} height={12} rx={2} />
    </svg>
  );
}

function IconCameraOff({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M15 10l4.553-2.07A1 1 0 0121 8.87v6.26a1 1 0 01-1.447.894L15 14" />
      <rect x={3} y={6} width={12} height={12} rx={2} />
      <line x1={3} y1={3} x2={21} y2={21} />
    </svg>
  );
}

function IconPhone({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.11-.21 11.36 11.36 0 003.56.71 1 1 0 011 1V21a1 1 0 01-1 1A17 17 0 013 5a1 1 0 011-1h3.5a1 1 0 011 1 11.36 11.36 0 00.71 3.56 1 1 0 01-.21 1.11z" />
    </svg>
  );
}

function IconPhoneOff({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M10.68 13.31a16 16 0 003.41 2.6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07" />
      <path d="M13.69 10.31a16 16 0 00-2.6-3.41L9.82 8.17A2 2 0 019.37 6.06a12.84 12.84 0 00-.7-2.81A2 2 0 007.08 2H4.08A2 2 0 002.1 4.18 19.79 19.79 0 005.17 12.81" />
      <line x1={3} y1={3} x2={21} y2={21} />
    </svg>
  );
}

function IconVideoPhone({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M15 10l4.553-2.07A1 1 0 0121 8.87v6.26a1 1 0 01-1.447.894L15 14" />
      <rect x={3} y={6} width={12} height={12} rx={2} />
    </svg>
  );
}

function IconSpeaker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 010 7.07" />
      <path d="M19.07 4.93a10 10 0 010 14.14" />
    </svg>
  );
}

function IconRotate({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M23 4v6h-6" />
      <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10" />
    </svg>
  );
}

function IconExpand({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1={21} y1={3} x2={14} y2={10} />
      <line x1={3} y1={21} x2={10} y2={14} />
    </svg>
  );
}

function IconCompress({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1={10} y1={14} x2={3} y2={21} />
      <line x1={21} y1={3} x2={14} y2={10} />
    </svg>
  );
}

function IconAlertCircle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx={12} cy={12} r={10} />
      <line x1={12} y1={8} x2={12} y2={12} />
      <line x1={12} y1={16} x2={12.01} y2={16} />
    </svg>
  );
}

// ─── CircleButton ─────────────────────────────────────────────────────────────

function CircleButton({
  onClick,
  label,
  ariaLabel,
  size = "md",
  variant = "default",
  children,
}: {
  onClick: () => void;
  label?: string;
  ariaLabel?: string;
  size?: "md" | "lg";
  variant?: "default" | "red" | "green" | "amber";
  children: React.ReactNode;
}) {
  const sizeClasses = size === "lg" ? "h-16 w-16" : "h-14 w-14";
  const colorClasses =
    variant === "red"
      ? "bg-red-600 hover:bg-red-700"
      : variant === "green"
        ? "bg-green-500 hover:bg-green-600"
        : variant === "amber"
          ? "bg-amber-500/80 hover:bg-amber-500"
          : "bg-white/20 hover:bg-white/30";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      className="flex flex-col items-center gap-1"
    >
      <div className={`${sizeClasses} flex items-center justify-center rounded-full ${colorClasses} transition-colors`}>
        {children}
      </div>
      {label && <span className="text-xs text-white/80">{label}</span>}
    </button>
  );
}

// ─── PeerAvatar ───────────────────────────────────────────────────────────────

function PeerAvatar({
  name,
  size = 120,
  pulse = false,
  ripple = false,
}: {
  name: string;
  size?: number;
  pulse?: boolean;
  ripple?: boolean;
}) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      {ripple && (
        <>
          <span
            className="call-ripple absolute rounded-full bg-white/20"
            style={{ width: size, height: size }}
          />
          <span
            className="call-ripple-delay absolute rounded-full bg-white/15"
            style={{ width: size, height: size }}
          />
        </>
      )}
      <div
        className={`relative z-10 flex items-center justify-center rounded-full bg-white font-heading font-bold text-agro-green ${pulse ? "animate-pulse" : ""}`}
        style={{ width: size, height: size, fontSize: size * 0.28 }}
      >
        {initials || "?"}
      </div>
    </div>
  );
}

// ─── AudioWaveform ────────────────────────────────────────────────────────────

function AudioWaveform({ active }: { active: boolean }) {
  const delays = ["0s", "0.1s", "0.2s", "0.1s", "0s"];
  return (
    <div className="flex items-end gap-1" aria-hidden="true" style={{ height: 28 }}>
      {delays.map((delay, i) => (
        <span
          key={i}
          className={`call-wave-bar${active ? "" : " call-wave-bar--paused"}`}
          style={{ animationDelay: delay }}
        />
      ))}
    </div>
  );
}

// ─── IncomingCallView ─────────────────────────────────────────────────────────

function IncomingCallView({
  state,
  onAccept,
  onReject,
}: {
  state: CallUiState;
  onAccept: () => void;
  onReject: () => void;
}) {
  const isVideo = state.call?.call_type === "video";
  return (
    <div className="flex flex-col items-center justify-between px-6 py-10" style={{ minHeight: "100%" }}>
      <div className="flex flex-col items-center gap-5 text-center">
        <PeerAvatar name={state.peerName || "?"} size={120} pulse />
        <div>
          <p className="font-heading text-2xl font-bold text-white">{state.peerName || "Unknown caller"}</p>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-white/70">
            {isVideo ? (
              <IconVideoPhone className="h-4 w-4" />
            ) : (
              <IconPhone className="h-4 w-4" />
            )}
            {isVideo ? "Incoming video call" : "Incoming audio call"}
          </p>
        </div>
      </div>

      <div className="flex items-end justify-center gap-16 pb-4">
        <CircleButton
          onClick={onReject}
          label="Decline"
          ariaLabel="Decline call"
          size="lg"
          variant="red"
        >
          <IconPhoneOff className="h-6 w-6 text-white" />
        </CircleButton>
        <CircleButton
          onClick={onAccept}
          label="Accept"
          ariaLabel="Accept call"
          size="lg"
          variant="green"
        >
          <IconPhone className="h-6 w-6 text-white" />
        </CircleButton>
      </div>
    </div>
  );
}

// ─── OutgoingCallView ─────────────────────────────────────────────────────────

function OutgoingCallView({
  state,
  onEnd,
}: {
  state: CallUiState;
  onEnd: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-between px-6 py-10" style={{ minHeight: "100%" }}>
      <div className="flex flex-col items-center gap-5 text-center">
        <PeerAvatar name={state.peerName || "?"} size={120} ripple />
        <div>
          <p className="font-heading text-2xl font-bold text-white">{state.peerName || "Contact"}</p>
          <div className="mt-1 flex items-center justify-center gap-1 text-sm text-white/70">
            <span>Calling</span>
            <span className="call-dot" style={{ animationDelay: "0s" }} />
            <span className="call-dot" style={{ animationDelay: "0.2s" }} />
            <span className="call-dot" style={{ animationDelay: "0.4s" }} />
          </div>
        </div>
      </div>

      <div className="flex justify-center pb-4">
        <CircleButton
          onClick={onEnd}
          label="Cancel"
          ariaLabel="Cancel call"
          size="lg"
          variant="red"
        >
          <IconPhoneOff className="h-6 w-6 text-white" />
        </CircleButton>
      </div>
    </div>
  );
}

// ─── ConnectingView ───────────────────────────────────────────────────────────

function ConnectingView({
  state,
  onEnd,
}: {
  state: CallUiState;
  onEnd: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-between px-6 py-10" style={{ minHeight: "100%" }}>
      <div className="flex flex-col items-center gap-5 text-center">
        <PeerAvatar name={state.peerName || "?"} size={120} ripple />
        <div>
          <p className="font-heading text-2xl font-bold text-white">{state.peerName || "Contact"}</p>
          <p className="mt-1 text-sm text-white/70">Connecting…</p>
        </div>
      </div>

      <div className="flex justify-center pb-4">
        <CircleButton
          onClick={onEnd}
          label="Cancel"
          ariaLabel="Cancel call"
          size="lg"
          variant="red"
        >
          <IconPhoneOff className="h-6 w-6 text-white" />
        </CircleButton>
      </div>
    </div>
  );
}

// ─── AudioCallView ────────────────────────────────────────────────────────────

function AudioCallView({
  state,
  onEnd,
  onToggleMute,
}: {
  state: CallUiState;
  onEnd: () => void;
  onToggleMute: () => void;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-between px-6 py-10">
      <div className="flex flex-col items-center gap-5 text-center">
        <PeerAvatar name={state.peerName || "?"} size={140} />
        <div>
          <p className="font-heading text-white" style={{ fontSize: "1.5rem", fontWeight: 700 }}>
            {state.peerName || "Contact"}
          </p>
          <p className="mt-1 text-sm text-white/70">{formatCallDuration(state.durationSeconds)}</p>
        </div>
        <AudioWaveform active={!state.muted} />
      </div>

      <div className="w-full">
        <div className="rounded-2xl bg-black/30 px-6 py-5">
          <div className="flex items-center justify-center gap-8">
            <CircleButton
              onClick={onToggleMute}
              label={state.muted ? "Unmute" : "Mute"}
              ariaLabel={state.muted ? "Unmute microphone" : "Mute microphone"}
              variant={state.muted ? "amber" : "default"}
            >
              {state.muted ? (
                <IconMicOff className="h-6 w-6 text-white" />
              ) : (
                <IconMic className="h-6 w-6 text-white" />
              )}
            </CircleButton>

            <button
              type="button"
              className="flex flex-col items-center gap-1 opacity-40 cursor-not-allowed"
              aria-label="Speaker"
              disabled
            >
              <div className="h-14 w-14 flex items-center justify-center rounded-full bg-white/20">
                <IconSpeaker className="h-6 w-6 text-white" />
              </div>
              <span className="text-xs text-white/80">Speaker</span>
            </button>

            <CircleButton
              onClick={onEnd}
              label="End call"
              ariaLabel="End call"
              size="lg"
              variant="red"
            >
              <IconPhoneOff className="h-6 w-6 text-white" />
            </CircleButton>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── VideoCallView ────────────────────────────────────────────────────────────

function VideoCallView({
  state,
  localStream,
  remoteStream,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onSwitchCamera,
  onToggleFullscreen,
}: {
  state: CallUiState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
  onToggleFullscreen: () => void;
}) {
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3000);
  }, []);

  // Schedule auto-hide on mount
  useEffect(() => {
    hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3000);
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  return (
    <div
      className="relative h-full w-full bg-black"
      onMouseMove={showControls}
      onTouchStart={showControls}
    >
      {/* Remote video — full screen */}
      <StreamVideo
        stream={remoteStream}
        speakerSelectionSupported={state.speakerSelectionSupported}
        className="h-full w-full object-cover"
      />

      {/* Local preview — bottom right */}
      <div className="absolute bottom-24 right-4 h-[90px] w-[120px] overflow-hidden rounded-xl border border-white/30 bg-black/60 shadow-lg">
        <StreamVideo stream={localStream} muted className="h-full w-full object-cover" />
      </div>

      {/* Top bar */}
      <div
        className={`call-controls-bar absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-4 py-3${controlsVisible ? "" : " call-controls-bar--hidden"}`}
      >
        <span className="font-heading text-sm font-bold text-white">AgroConnect</span>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-white/90">{state.peerName}</span>
          <span className="text-sm text-white/70">{formatCallDuration(state.durationSeconds)}</span>
          <span className="h-2 w-2 rounded-full bg-fresh-green" aria-label="Connected" />
        </div>
      </div>

      {/* Bottom controls bar */}
      <div
        className={`call-controls-bar absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-6 pt-10${controlsVisible ? "" : " call-controls-bar--hidden"}`}
      >
        <div className="flex items-center justify-center gap-6">
          <CircleButton
            onClick={onToggleMute}
            label={state.muted ? "Unmute" : "Mute"}
            ariaLabel={state.muted ? "Unmute microphone" : "Mute microphone"}
            variant={state.muted ? "amber" : "default"}
          >
            {state.muted ? (
              <IconMicOff className="h-6 w-6 text-white" />
            ) : (
              <IconMic className="h-6 w-6 text-white" />
            )}
          </CircleButton>

          <CircleButton
            onClick={onToggleCamera}
            label={state.cameraOff ? "Cam on" : "Cam off"}
            ariaLabel={state.cameraOff ? "Turn camera on" : "Turn camera off"}
            variant={state.cameraOff ? "amber" : "default"}
          >
            {state.cameraOff ? (
              <IconCameraOff className="h-6 w-6 text-white" />
            ) : (
              <IconCamera className="h-6 w-6 text-white" />
            )}
          </CircleButton>

          {state.canSwitchCamera && (
            <CircleButton
              onClick={onSwitchCamera}
              label="Flip"
              ariaLabel="Switch camera"
            >
              <IconRotate className="h-6 w-6 text-white" />
            </CircleButton>
          )}

          <CircleButton
            onClick={onToggleFullscreen}
            label={state.fullscreen ? "Exit" : "Full"}
            ariaLabel={state.fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {state.fullscreen ? (
              <IconCompress className="h-6 w-6 text-white" />
            ) : (
              <IconExpand className="h-6 w-6 text-white" />
            )}
          </CircleButton>

          <CircleButton
            onClick={onEnd}
            label="End"
            ariaLabel="End call"
            size="lg"
            variant="red"
          >
            <IconPhoneOff className="h-6 w-6 text-white" />
          </CircleButton>
        </div>
      </div>
    </div>
  );
}

// ─── EndedView ────────────────────────────────────────────────────────────────

function EndedView({ state }: { state: CallUiState }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-10 text-center" style={{ minHeight: "100%" }}>
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20">
        <IconPhone className="h-7 w-7 text-white/60" />
      </div>
      <div>
        <p className="font-heading text-xl font-bold text-white">Call ended</p>
        {state.durationSeconds > 0 && (
          <p className="mt-1 text-sm text-white/70">{formatCallDuration(state.durationSeconds)}</p>
        )}
      </div>
    </div>
  );
}

// ─── ErrorView ────────────────────────────────────────────────────────────────

function ErrorView({
  state,
  onDismiss,
}: {
  state: CallUiState;
  onDismiss: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-10 text-center" style={{ minHeight: "100%" }}>
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500/30">
        <IconAlertCircle className="h-8 w-8 text-red-300" />
      </div>
      <div>
        <p className="font-heading text-xl font-bold text-white">Call unavailable</p>
        {state.error && <p className="mt-2 max-w-xs text-sm text-white/80">{state.error}</p>}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="mt-2 rounded-full bg-white/20 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/30"
      >
        Dismiss
      </button>
    </div>
  );
}

// ─── CallOverlay ──────────────────────────────────────────────────────────────

function CallOverlay({
  overlayRef,
  state,
  localStream,
  remoteStream,
  onAccept,
  onReject,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onSwitchCamera,
  onToggleFullscreen,
}: {
  overlayRef: React.RefObject<HTMLDivElement | null>;
  state: CallUiState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onAccept: () => Promise<void>;
  onReject: () => Promise<void>;
  onEnd: () => Promise<void>;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
  onToggleFullscreen: () => void;
}) {
  if (state.phase === "idle") return null;

  const isVideoCall = state.call?.call_type === "video";
  const isConnectedVideo = state.phase === "connected" && isVideoCall;

  // Video call gets a full-screen black treatment; all others use the brand gradient
  const bgClass = isConnectedVideo
    ? "bg-black"
    : state.phase === "error"
      ? "bg-gradient-to-br from-red-900/90 via-deep-navy to-deep-navy"
      : "bg-gradient-to-br from-agro-green to-deep-navy";

  // Height: video connected = full viewport; others = auto-height centered card
  const isFullHeight = isConnectedVideo || state.phase === "incoming" || state.phase === "connected";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={
        state.phase === "incoming"
          ? "Incoming call"
          : state.phase === "outgoing"
            ? "Outgoing call"
            : "Active call"
      }
    >
      {/* Backdrop for non-full-height phases */}
      {!isFullHeight && (
        <div className="absolute inset-0 bg-deep-navy/60 backdrop-blur-sm" />
      )}

      <div
        ref={overlayRef}
        className={`relative ${isFullHeight ? "h-full w-full" : "w-full max-w-sm mx-4 rounded-3xl overflow-hidden shadow-2xl"} ${bgClass}`}
        style={isFullHeight ? {} : { minHeight: 420 }}
      >
        {state.phase === "incoming" && (
          <IncomingCallView
            state={state}
            onAccept={() => void onAccept()}
            onReject={() => void onReject()}
          />
        )}

        {state.phase === "outgoing" && (
          <OutgoingCallView
            state={state}
            onEnd={() => void onEnd()}
          />
        )}

        {state.phase === "connecting" && (
          <ConnectingView
            state={state}
            onEnd={() => void onEnd()}
          />
        )}

        {state.phase === "connected" && isVideoCall && (
          <VideoCallView
            state={state}
            localStream={localStream}
            remoteStream={remoteStream}
            onEnd={() => void onEnd()}
            onToggleMute={onToggleMute}
            onToggleCamera={onToggleCamera}
            onSwitchCamera={onSwitchCamera}
            onToggleFullscreen={onToggleFullscreen}
          />
        )}

        {state.phase === "connected" && !isVideoCall && (
          <AudioCallView
            state={state}
            onEnd={() => void onEnd()}
            onToggleMute={onToggleMute}
          />
        )}

        {state.phase === "ended" && <EndedView state={state} />}

        {state.phase === "error" && (
          <ErrorView
            state={state}
            onDismiss={() => void onEnd()}
          />
        )}

        {/* Inline error banner for non-terminal phases */}
        {state.error &&
          state.phase !== "error" &&
          state.phase !== "ended" && (
            <div className="absolute inset-x-4 top-4 rounded-xl bg-red-600/80 px-4 py-2 text-xs font-medium text-white backdrop-blur-sm">
              {state.error}
            </div>
          )}
      </div>
    </div>
  );
}
