"use client";

import {
  CallingState,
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
import { parseOnAir, type OnAirOverride } from "../lib/programme";
import ProgrammeGuide, { useProgrammeNow } from "./programme";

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

// WebKit (Safari, and every browser on iPhone/iPad). Same test the Stream SDK
// uses, plus iOS detection for Chrome/Firefox/Edge on iOS.
// Android (and desktop Chrome-family) browsers only treat a page as playing
// media (media notification, kept running in the background) while a normal,
// file-based media element plays. The broadcast arrives as a WebRTC
// MediaStream, which doesn't count, so on Samsung and other strict Android
// builds the browser was suspended seconds after minimising. A looping,
// inaudible clip played alongside keeps the page in the media-playing state.
let keepAliveUrl: string | null = null;
function getKeepAliveUrl(): string {
  if (keepAliveUrl) return keepAliveUrl;
  const rate = 8000;
  const samples = rate * 10; // > 5 s, so Chrome treats it as real media
  const buf = new ArrayBuffer(44 + samples * 2);
  const v = new DataView(buf);
  const text = (at: number, str: string) =>
    [...str].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true); // PCM chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  v.setUint32(40, samples * 2, true);
  // ±1 of 32767: inaudible, but not digital silence (which some browsers
  // treat as "not playing").
  for (let i = 0; i < samples; i++) v.setInt16(44 + i * 2, i % 2 ? 1 : -1, true);
  keepAliveUrl = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  return keepAliveUrl;
}

function isWebKit(): boolean {
  return detectIOS() || /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
}

const JOIN_RETRY_BASE_MS = 5_000;
const JOIN_RETRY_MAX_MS = 60_000;
const RESTART_DELAY_MS = 3_000;
// After a lost connection (network change, signal drop) start a fresh
// session by ourselves, backing off 3 s → 60 s, until the listener stops.
const RECOVER_MAX_MS = 60_000;
// Keep showing LIVE this long after the audio level drops (pauses in speech).
const LIVE_HOLD_MS = 2_000;
const SILENCE_LEVEL = 5; // average frequency level below this counts as silence

// iOS: play as media rather than "ambient" sound, so the ring/silent switch
// doesn't mute Web Audio (Safari 16.4+; ignored elsewhere).
function requestMediaAudioSession() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (!session) return;
  try {
    session.type = "playback";
  } catch {
    // not supported
  }
}

type Phase = "connecting" | "waiting" | "live" | "retrying" | "ended" | "error";
type SessionStatus = { phase: Phase; audioStream?: MediaStream };

/**
 * Connects to Stream only while mounted (i.e. while the listener is playing),
 * with a per-listener token from /api/stream-token. The SDK calls the token
 * provider again by itself when the token expires.
 */
function RadioSession({
  onStatus,
  onOnAir,
}: {
  onStatus: (s: SessionStatus) => void;
  onOnAir: (o: OnAirOverride) => void;
}) {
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
        <AudioOnlyCall onStatus={onStatus} onOnAir={onOnAir} />
      </StreamCall>
    </StreamVideo>
  );
}

function AudioOnlyCall({
  onStatus,
  onOnAir,
}: {
  onStatus: (s: SessionStatus) => void;
  onOnAir: (o: OnAirOverride) => void;
}) {
  const call = useCall();
  const { useIsCallLive, useCallCallingState, useRemoteParticipants, useCallCustomData } =
    useCallStateHooks();
  // The studio's "now on air" setting, pushed live by Stream (no polling).
  const onAirRaw = useCallCustomData()?.onAir;
  const reportOnAir = useEffectEvent(onOnAir);
  const onAirKey = JSON.stringify(onAirRaw ?? null);
  useEffect(() => {
    reportOnAir(parseOnAir(JSON.parse(onAirKey)));
  }, [onAirKey]);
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

  // Playback happens in RadioApp, from audio output unlocked in the user's tap.
  // (The SDK's own audio elements start playing seconds after the tap, which
  // iOS and some desktop browsers block as autoplay.) No video is rendered or
  // subscribed to.
  return null;
}

type AudioGraph = {
  ctx: AudioContext;
  /** Everything we play goes through here. */
  gain: GainNode;
  /**
   * Stream played by the <audio> output element. Elsewhere the audio goes
   * gain → dest → element. On WebKit it goes gain → speakers (the Stream
   * SDK's proven Safari route) and the element plays this stream silently,
   * which keeps iOS in media-playback mode (not muted by the silent switch).
   */
  dest: MediaStreamAudioDestinationNode | null;
};

export default function RadioApp() {
  const [isPlaying, setIsPlaying] = useState(false);
  // Studio override from the Stream connection while playing; undefined
  // otherwise (the programme guide then fetches it).
  const [streamOnAir, setStreamOnAir] = useState<OnAirOverride | undefined>(undefined);
  const programme = useProgrammeNow(streamOnAir);
  const onAirTitle =
    programme.state?.currentSegment?.title ?? programme.state?.current?.title ?? null;
  const [status, setStatus] = useState<SessionStatus>({ phase: "connecting" });
  const [sessionKey, setSessionKey] = useState(0);
  const [visualizerOk, setVisualizerOk] = useState(false);
  const [levelHasAudio, setLevelHasAudio] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const graphRef = useRef<AudioGraph | null>(null);
  // Whether the listener wants audio (between Start and Stop). Auto-resume
  // must never restart audio after Stop.
  const wantPlayingRef = useRef(false);
  // Audible element. Started inside the user's tap, so no browser treats the
  // later broadcast audio as autoplay. Being a playing media element also
  // gives the page media status: lock-screen / notification controls and
  // background playback where the OS allows it.
  const outputElRef = useRef<HTMLAudioElement>(null);
  // Muted element holding the remote stream: Chrome only delivers remote
  // WebRTC audio to Web Audio while the stream is attached to a media element.
  const sinkElRef = useRef<HTMLAudioElement>(null);
  // Keeps Android/Chrome in the media-playing state (see getKeepAliveUrl).
  const keepAliveElRef = useRef<HTMLAudioElement>(null);
  const waveformRef = useRef<HTMLDivElement>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recoverAttemptsRef = useRef(0);
  // false on the server, real value in the browser (no hydration mismatch)
  const isIOS = useSyncExternalStore(noSubscribe, detectIOS, () => false);

  const scheduleRestart = (delay: number) => {
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    restartTimerRef.current = setTimeout(() => {
      restartTimerRef.current = null;
      if (wantPlayingRef.current) setSessionKey((k) => k + 1);
    }, delay);
  };

  const handleStatus = (next: SessionStatus) => {
    if (next.phase === "live" || next.phase === "waiting") recoverAttemptsRef.current = 0;
    if (next.phase === "error" && wantPlayingRef.current) {
      // The connection is gone and the SDK gave up. Nobody sees an error on
      // a locked phone, so reconnect by ourselves.
      recoverAttemptsRef.current += 1;
      setStatus(next);
      scheduleRestart(
        Math.min(RESTART_DELAY_MS * 2 ** (recoverAttemptsRef.current - 1), RECOVER_MAX_MS),
      );
      return;
    }
    if (next.phase === "ended") {
      // A left call can't be rejoined: start a fresh session, which waits
      // for the broadcast to go live again.
      // The pause avoids a tight loop if a fresh session also ends at once.
      setStatus({ phase: "waiting" });
      scheduleRestart(RESTART_DELAY_MS);
      return;
    }
    setStatus(next);
  };

  const ensureGraph = (): AudioGraph | null => {
    if (graphRef.current) return graphRef.current;
    try {
      const ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = 1;
      const dest =
        typeof ctx.createMediaStreamDestination === "function"
          ? ctx.createMediaStreamDestination()
          : null;
      gain.connect(isWebKit() || !dest ? ctx.destination : dest);
      graphRef.current = { ctx, gain, dest };
    } catch (err) {
      console.warn("Web Audio unavailable; playing the stream directly:", err);
      graphRef.current = null;
    }
    return graphRef.current;
  };

  // Must run inside a user gesture (tap/click/media key).
  const playKeepAlive = () => {
    const ka = keepAliveElRef.current;
    if (!ka || isWebKit()) return; // iOS/Safari keep playing without it
    if (!ka.src) ka.src = getKeepAliveUrl();
    ka.loop = true;
    ka.muted = false; // muted media doesn't count as playing
    ka.play().catch(() => {});
  };

  const startOutput = () => {
    playKeepAlive();
    const out = outputElRef.current;
    const graph = ensureGraph();
    setVisualizerOk(!!graph);
    if (graph) {
      graph.ctx
        .resume()
        .then(() => setAudioBlocked(graph.ctx.state !== "running"))
        .catch(() => setAudioBlocked(true));
      if (graph.dest && out) {
        out.srcObject = graph.dest.stream;
        out.muted = false;
        out.play().catch((err: DOMException) => {
          if (err.name === "NotAllowedError") setAudioBlocked(true);
        });
      }
    }
  };

  const start = () => {
    wantPlayingRef.current = true;
    recoverAttemptsRef.current = 0;
    requestMediaAudioSession();
    setAudioBlocked(false);
    startOutput();
    setStatus({ phase: "connecting" });
    setIsPlaying(true);
  };

  // Fallback if a browser still refused sound (or the OS interrupted it):
  // this tap is a fresh user gesture.
  const unlockAudio = () => {
    setAudioBlocked(false);
    const graph = graphRef.current;
    graph?.ctx
      .resume()
      .then(() => setAudioBlocked(graph.ctx.state !== "running"))
      .catch(() => setAudioBlocked(true));
    outputElRef.current?.play().catch(() => setAudioBlocked(true));
    playKeepAlive();
  };

  const stop = () => {
    wantPlayingRef.current = false;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    setIsPlaying(false);
    setStreamOnAir(undefined);
    setStatus({ phase: "connecting" }); // drops the stream: disconnects playback
    setLevelHasAudio(false);
    setAudioBlocked(false);
    for (const el of [outputElRef.current, sinkElRef.current]) {
      if (!el) continue;
      el.pause();
      el.srcObject = null;
    }
    keepAliveElRef.current?.pause();
    graphRef.current?.ctx.suspend().catch(() => {});
  };

  // Connect the broadcaster's audio to the output and drive the wave bars.
  useEffect(() => {
    const sink = sinkElRef.current;
    const out = outputElRef.current;
    const stream = status.audioStream;
    if (!sink || !out || !stream) return;

    sink.srcObject = stream;
    sink.muted = true; // muted media can always play
    sink.play().catch(() => {});

    const graph = graphRef.current;
    if (!graph) {
      // No Web Audio: play the stream on the audible element directly.
      out.srcObject = stream;
      out.muted = false;
      out.play().catch((err: DOMException) => {
        if (err.name === "NotAllowedError") setAudioBlocked(true);
      });
      return () => {
        sink.pause();
        sink.srcObject = null;
        out.pause();
        out.srcObject = null;
      };
    }

    const { ctx, gain } = graph;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    source.connect(analyser);
    source.connect(gain);

    // The OS can suspend/interrupt audio (calls, Siri, backgrounding). Try to
    // resume by ourselves; if the browser insists on a tap, show the button.
    const tryResume = () => {
      if (!wantPlayingRef.current) return;
      if (out.srcObject && out.paused) {
        out.play().catch(() => setAudioBlocked(true));
      }
      const ka = keepAliveElRef.current;
      if (ka?.src && ka.paused) ka.play().catch(() => {});
      if (ctx.state === "running") {
        if (!out.paused || !out.srcObject) setAudioBlocked(false);
        return;
      }
      ctx
        .resume()
        .then(() => setAudioBlocked(ctx.state !== "running"))
        .catch(() => setAudioBlocked(true));
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") tryResume();
    };
    ctx.addEventListener("statechange", tryResume);
    document.addEventListener("visibilitychange", onVisible);

    const data = new Uint8Array(analyser.frequencyBinCount);
    const bars = Array.from(waveformRef.current?.children ?? []) as HTMLElement[];
    let lastAudibleAt = -Infinity;
    let frame = 0;
    const tick = () => {
      analyser.getByteFrequencyData(data);
      const average = data.reduce((a, b) => a + b, 0) / data.length;
      const now = performance.now();
      if (average > SILENCE_LEVEL) lastAudibleAt = now;
      setLevelHasAudio(now - lastAudibleAt < LIVE_HOLD_MS);
      bars.forEach((bar, i) => {
        const intensity = data[i * 5] || average;
        bar.style.transform = `scaleY(${Math.max(0.2, intensity / 128)})`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      ctx.removeEventListener("statechange", tryResume);
      document.removeEventListener("visibilitychange", onVisible);
      source.disconnect();
      sink.pause();
      sink.srcObject = null;
      // The output element keeps playing (silence) between streams, so media
      // controls and background status survive reconnects.
      bars.forEach((bar) => (bar.style.transform = ""));
      setLevelHasAudio(false);
    };
  }, [status.audioStream]);

  useEffect(
    () => () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      graphRef.current?.ctx.close().catch(() => {});
      graphRef.current = null; // a closed context can't be resumed
    },
    [],
  );

  // Back online, or the listener returned to the page: don't wait out the
  // backoff, reconnect now.
  const reconnectNow = useEffectEvent(() => {
    if (!wantPlayingRef.current || status.phase !== "error") return;
    if (document.visibilityState !== "visible" && !navigator.onLine) return;
    scheduleRestart(0);
  });
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") reconnectNow();
    };
    window.addEventListener("online", reconnectNow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", reconnectNow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Lock-screen / notification title: what's on air now.
  useEffect(() => {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: onAirTitle ?? "Jalsa Radio",
      artist: onAirTitle ? "Jalsa Radio · Jalsa Nigeria" : "Jalsa Nigeria · Live",
      album: "Live broadcast",
      artwork: [{ src: "/logo.png", sizes: "474x474", type: "image/png" }],
    });
  }, [onAirTitle]);

  // Lock-screen / notification / media-key controls (Media Session API).
  // Handlers run from a user action, so starting audio there is allowed.
  const onMediaPlay = useEffectEvent(() => {
    if (!isPlaying) start();
    else unlockAudio();
  });
  const onMediaStop = useEffectEvent(() => {
    if (isPlaying) stop();
  });
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const actions: [MediaSessionAction, MediaSessionActionHandler | null][] = [
      ["play", () => onMediaPlay()],
      ["pause", () => onMediaStop()],
      ["stop", () => onMediaStop()],
      // Live radio: no seeking or skipping.
      ["seekbackward", null],
      ["seekforward", null],
      ["seekto", null],
      ["previoustrack", null],
      ["nexttrack", null],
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
      pill = { text: "Connection lost. Reconnecting...", className: "error" };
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

          {isPlaying && audioBlocked && (
            <button className="play-button unlock-audio-button" onClick={unlockAudio}>
              Tap to hear audio
            </button>
          )}

          {isIOS && (
            <p className="listening-tip">
              <strong>Tip:</strong> You can lock your screen or switch apps and keep
              listening. If the audio stops, come back here and tap Start Listening again.
            </p>
          )}
        </div>

        {/* Playback elements: no controls, so they aren't visible. */}
        <audio
          ref={outputElRef}
          playsInline
          onPause={() => {
            // Paused by the OS/browser (not by Stop): offer to resume.
            if (wantPlayingRef.current && document.visibilityState === "visible") {
              setAudioBlocked(true);
            }
          }}
        />
        <audio ref={sinkElRef} playsInline muted />
        <audio ref={keepAliveElRef} playsInline loop preload="auto" />
        {isPlaying && (
          <RadioSession key={sessionKey} onStatus={handleStatus} onOnAir={setStreamOnAir} />
        )}

        <ProgrammeGuide now={programme.now} state={programme.state} />
      </main>
    </StreamTheme>
  );
}
