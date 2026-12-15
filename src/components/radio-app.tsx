"use client";

import {
  CallingState,
  ParticipantsAudio,
  StreamCall,
  StreamTheme,
  StreamVideo,
  StreamVideoClient,
  hasAudio as hasAudioTrack,
  useCall,
  useCallStateHooks,
  type Call,
} from "@stream-io/video-react-sdk";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { fetchStreamToken, getListenerId } from "../lib/listener-id";
import HeaderCard from "./header";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY ?? "";
const callId = process.env.NEXT_PUBLIC_STREAM_CALL_ID ?? "";

// iPhone/iPad (including iPadOS, which reports itself as a Mac).
function detectIOS(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}
const noSubscribe = () => () => {};

const JOIN_RETRY_BASE_MS = 5_000;
const JOIN_RETRY_MAX_MS = 60_000;
const RESTART_DELAY_MS = 3_000;

type Phase = "connecting" | "waiting" | "live" | "retrying" | "ended" | "error";
type SessionStatus = { phase: Phase; audioStream?: MediaStream };

/**
 * Connects to Stream only while mounted (i.e. while the listener is playing),
 * with a per-listener token from /api/stream-token. The SDK calls the token
 * provider again by itself when the token expires.
 */
function RadioSession({ onStatus }: { onStatus: (s: SessionStatus) => void }) {
  const [session, setSession] = useState<{ client: StreamVideoClient; call: Call } | null>(null);
  const reportStatus = useEffectEvent(onStatus);

  useEffect(() => {
    let cancelled = false;
    let client: StreamVideoClient | undefined;
    let call: Call | undefined;

    (async () => {
      try {
        if (!apiKey || !callId) throw new Error("Stream API key / call ID not configured");
        const userId = getListenerId();
        client = new StreamVideoClient({ apiKey });
        call = client.call("livestream", callId);
        // Audio only: never subscribe to video tracks, so listeners are billed
        // at the audio rate and don't download video even if the source sends it.
        call.setIncomingVideoEnabled(false);
        await client.connectUser({ id: userId }, () => fetchStreamToken(userId));
        // Listeners never publish; make sure call settings can't turn devices on.
        await Promise.all([call.camera.disable(), call.microphone.disable()]);
        await call.get(); // loads state and watches for go-live / stop-live
        if (!cancelled) setSession({ client, call });
      } catch (err) {
        console.error("Failed to connect to the radio:", err);
        if (!cancelled) reportStatus({ phase: "error" });
      }
    })();

    return () => {
      cancelled = true;
      const c = client;
      (call?.leave() ?? Promise.resolve())
        .catch(() => {})
        .finally(() => c?.disconnectUser().catch(() => {}));
    };
  }, []);

  if (!session) return null;
  return (
    <StreamVideo client={session.client}>
      <StreamCall call={session.call}>
        <AudioOnlyCall onStatus={onStatus} />
      </StreamCall>
    </StreamVideo>
  );
}

function AudioOnlyCall({ onStatus }: { onStatus: (s: SessionStatus) => void }) {
  const call = useCall();
  const { useIsCallLive, useCallCallingState, useRemoteParticipants } = useCallStateHooks();
  const isLive = useIsCallLive();
  const callingState = useCallCallingState();
  const remoteParticipants = useRemoteParticipants();
  const reportStatus = useEffectEvent(onStatus);
  const [retryPending, setRetryPending] = useState(false);
  const failuresRef = useRef(0);

  // Join once the broadcast is live (viewers can't join backstage).
  // A failed join() puts the call back to IDLE, so back off before retrying
  // instead of letting this effect fire again immediately.
  useEffect(() => {
    if (!call || !isLive || retryPending || callingState !== CallingState.IDLE) return;
    call
      .join()
      .then(() => {
        failuresRef.current = 0;
        call.setIncomingVideoEnabled(false);
      })
      .catch((err) => {
        console.error("Failed to join the broadcast:", err);
        failuresRef.current += 1;
        setRetryPending(true);
      });
  }, [call, isLive, retryPending, callingState]);

  useEffect(() => {
    if (!retryPending) return;
    const delay = Math.min(
      JOIN_RETRY_BASE_MS * 2 ** (failuresRef.current - 1),
      JOIN_RETRY_MAX_MS,
    );
    const id = setTimeout(() => setRetryPending(false), delay);
    return () => clearTimeout(id);
  }, [retryPending]);

  // The OBS/RTMP source shows up as a remote participant with an audio track.
  const audioStream = remoteParticipants.find(hasAudioTrack)?.audioStream;

  useEffect(() => {
    let phase: Phase;
    if (callingState === CallingState.LEFT) phase = "ended";
    else if (callingState === CallingState.RECONNECTING_FAILED) phase = "error";
    else if (!isLive) phase = "waiting";
    else if (retryPending) phase = "retrying";
    else if (callingState !== CallingState.JOINED) phase = "connecting";
    else phase = "live";
    reportStatus({ phase, audioStream: phase === "live" ? audioStream : undefined });
  }, [isLive, callingState, retryPending, audioStream]);

  // Renders <audio> elements only; no video element, no video subscription.
  return <ParticipantsAudio participants={remoteParticipants} />;
}

export default function RadioApp() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [status, setStatus] = useState<SessionStatus>({ phase: "connecting" });
  const [sessionKey, setSessionKey] = useState(0);
  const [visualizerOk, setVisualizerOk] = useState(false);
  const [levelHasAudio, setLevelHasAudio] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const waveformRef = useRef<HTMLDivElement>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // false on the server, real value in the browser (no hydration mismatch)
  const isIOS = useSyncExternalStore(noSubscribe, detectIOS, () => false);

  const handleStatus = (next: SessionStatus) => {
    if (next.phase === "ended") {
      // A left call can't be rejoined: start a fresh session, which waits
      // for the broadcast to go live again.
      // The pause avoids a tight loop if a fresh session also ends at once.
      setStatus({ phase: "waiting" });
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      restartTimerRef.current = setTimeout(() => {
        restartTimerRef.current = null;
        setSessionKey((k) => k + 1);
      }, RESTART_DELAY_MS);
      return;
    }
    setStatus(next);
  };

  const start = () => {
    // Create/resume the AudioContext inside the click so browsers allow it.
    try {
      audioContextRef.current ??= new AudioContext();
      // Only trust the level meter once the context is actually running.
      audioContextRef.current
        .resume()
        .then(() => setVisualizerOk(audioContextRef.current?.state === "running"))
        .catch(() => setVisualizerOk(false));
    } catch (err) {
      console.warn("Audio visualisation unavailable:", err);
      setVisualizerOk(false);
    }
    setStatus({ phase: "connecting" });
    setIsPlaying(true);
  };

  const stop = () => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    setIsPlaying(false);
    setLevelHasAudio(false);
    audioContextRef.current?.suspend().catch(() => {});
  };

  // Drive the wave bars from the broadcaster's audio level.
  useEffect(() => {
    const ctx = audioContextRef.current;
    const stream = status.audioStream;
    if (!ctx || !stream) return;

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    source.connect(analyser); // analysis only; playback is the <audio> element
    const data = new Uint8Array(analyser.frequencyBinCount);
    const bars = Array.from(waveformRef.current?.children ?? []) as HTMLElement[];

    let frame = 0;
    const tick = () => {
      analyser.getByteFrequencyData(data);
      const average = data.reduce((a, b) => a + b, 0) / data.length;
      setLevelHasAudio(average > 5); // near-silence counts as no audio
      bars.forEach((bar, i) => {
        const intensity = data[i * 5] || average;
        bar.style.transform = `scaleY(${Math.max(0.2, intensity / 128)})`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      bars.forEach((bar) => (bar.style.transform = ""));
      setLevelHasAudio(false);
    };
  }, [status.audioStream]);

  useEffect(
    () => () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      audioContextRef.current?.close().catch(() => {});
      audioContextRef.current = null; // a closed context can't be resumed
    },
    [],
  );

  // Lock-screen / notification controls (Media Session API).
  const onMediaPlay = useEffectEvent(() => {
    if (!isPlaying) start();
  });
  const onMediaStop = useEffectEvent(() => {
    if (isPlaying) stop();
  });
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title: "Jalsa Radio",
      artist: "Jalsa Nigeria · Live",
      artwork: [{ src: "/logo.png", sizes: "474x474", type: "image/png" }],
    });
    const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => onMediaPlay()],
      ["pause", () => onMediaStop()],
      ["stop", () => onMediaStop()],
    ];
    for (const [action, handler] of actions) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // action not supported by this browser
      }
    }
    return () => {
      for (const [action] of actions) {
        try {
          ms.setActionHandler(action, null);
        } catch {}
      }
      ms.metadata = null;
      ms.playbackState = "none";
    };
  }, []);

  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    }
  }, [isPlaying]);

  const { phase, audioStream } = status;
  // Without Web Audio we can't measure level; fall back to "a track exists".
  const audible = phase === "live" && (visualizerOk ? levelHasAudio : !!audioStream);

  let pill: { text: string; className: string } | null = null;
  if (isPlaying) {
    if (phase === "connecting") pill = { text: "Connecting to radio...", className: "connecting" };
    else if (phase === "waiting")
      pill = { text: "Waiting for the broadcast to start...", className: "connecting" };
    else if (phase === "retrying")
      pill = { text: "Connection problem. Retrying...", className: "connecting" };
    else if (phase === "error")
      pill = { text: "Couldn't connect. Stop and try again.", className: "error" };
    else if (!audible) pill = { text: "Waiting for audio...", className: "no-audio" };
    else pill = { text: "🔴 LIVE", className: "" };
  }

  return (
    <StreamTheme style={{ fontFamily: "sans-serif", color: "white" }}>
      <HeaderCard />
      <main className="main-content">
        <div role="status" aria-live="polite">
          {pill && <div className={`live-pill ${pill.className}`}>{pill.text}</div>}
        </div>

        <div className="audio-player-container">
          <div ref={waveformRef} className={`waveform ${audible ? "playing" : ""}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i}></span>
            ))}
          </div>

          <button
            className={isPlaying ? "stop-button" : "play-button"}
            onClick={isPlaying ? stop : start}
          >
            {isPlaying ? "Stop Listening" : "Start Listening"}
          </button>

          {isIOS && (
            <p className="listening-tip">
              On iPhone and iPad, keep this page open while listening. Audio may stop
              if you switch apps or lock the screen.
            </p>
          )}
        </div>

        {isPlaying && <RadioSession key={sessionKey} onStatus={handleStatus} />}
      </main>
    </StreamTheme>
  );
}
