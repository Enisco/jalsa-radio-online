"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  EVENT_NAME,
  EVENT_THEME,
  FM_FREQUENCIES,
  PROGRAMME,
  TZ_LABEL,
  defaultDayIndex,
  formatDuration,
  formatLocal,
  formatWAT,
  getNowState,
  type Credit,
  type NowState,
  type OnAirOverride,
  type ProgrammeItem,
  type Segment,
} from "../lib/programme";

const TICK_MS = 15_000;
// Only while the page is on screen and not connected to the broadcast (a
// connected player gets the studio override from Stream, pushed live). Every
// request counts against Vercel's monthly allowance, so keep this sparse.
const OVERRIDE_POLL_MS = 60_000;
// Jalsa itself starts with Day 1 (the first day is test transmissions).
const JALSA_START_MS = PROGRAMME[1].items[0].startMs;
// Off air for longer than this (overnight): show the big countdown.
const LONG_GAP_MS = 60 * 60_000;

// Development only: ?at=2026-12-18T17:45 previews the page at that WAT time.
// (process.env.NODE_ENV is fixed at build time, so this is removed from
// production builds.)
const DEV_OFFSET_MS =
  process.env.NODE_ENV !== "production" && typeof window !== "undefined"
    ? (() => {
        const at = new URLSearchParams(window.location.search).get("at");
        const t = at ? Date.parse(`${at}:00+01:00`) : NaN;
        return Number.isNaN(t) ? 0 : t - Date.now();
      })()
    : 0;
const clockNow = () => Date.now() + DEV_OFFSET_MS;

// ---------------------------------------------------------------------------
// Clock + studio override

function subscribeClock(cb: () => void) {
  const t = setInterval(cb, TICK_MS);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(t);
    document.removeEventListener("visibilitychange", cb);
  };
}
// Rounded, so the snapshot is stable between ticks. 0 on the server.
const clockSnapshot = () => Math.floor(clockNow() / TICK_MS) * TICK_MS;

// A separate one-second clock, used only by the countdown, so nothing else
// (the player included) re-renders every second.
function subscribeSecond(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}
const secondSnapshot = () => Math.floor(clockNow() / 1000) * 1000;

function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** Live countdown: days (if any), hours, minutes, seconds. */
function Countdown({ target }: { target: number }) {
  const now = useSyncExternalStore(subscribeSecond, secondSnapshot, () => 0);
  if (!now) return <div className="countdown-units" aria-hidden />;
  const { days, hours, minutes, seconds } = splitDuration(target - now);
  const units: [number, string][] = [
    ...(days ? [[days, days === 1 ? "day" : "days"] as [number, string]] : []),
    [hours, hours === 1 ? "hour" : "hours"],
    [minutes, minutes === 1 ? "minute" : "minutes"],
    [seconds, seconds === 1 ? "second" : "seconds"],
  ];
  return (
    <div className="countdown-units" role="timer" aria-live="off">
      {units.map(([value, label]) => (
        <span key={label.replace(/s$/, "")} className="countdown-unit">
          <span className="countdown-number">{String(value).padStart(2, "0")}</span>
          <span className="countdown-unit-label">{label}</span>
        </span>
      ))}
    </div>
  );
}

/** Compact "12:05" / "1:02:05" countdown for short gaps. */
function ShortCountdown({ target }: { target: number }) {
  const now = useSyncExternalStore(subscribeSecond, secondSnapshot, () => 0);
  if (!now) return null;
  const { days, hours, minutes, seconds } = splitDuration(target - now);
  const h = days * 24 + hours;
  const mm = String(minutes).padStart(h ? 2 : 1, "0");
  const ss = String(seconds).padStart(2, "0");
  return <span className="short-countdown">{h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`}</span>;
}

/**
 * @param streamOverride the studio override as received over the listener's
 *   Stream connection; undefined when not connected (then it's fetched).
 */
export function useProgrammeNow(streamOverride?: OnAirOverride): {
  now: number;
  state: NowState | null;
} {
  const now = useSyncExternalStore(subscribeClock, clockSnapshot, () => 0);
  const [fetched, setFetched] = useState<OnAirOverride>(null);
  const connected = streamOverride !== undefined;
  const override = connected ? streamOverride : fetched;

  useEffect(() => {
    if (connected) return;
    let cancelled = false;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/on-air")
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { override: OnAirOverride } | null) => {
          if (!cancelled && data) setFetched(data.override);
        })
        .catch(() => {});
    };
    load();
    const t = setInterval(load, OVERRIDE_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [connected]);

  return { now, state: now ? getNowState(now, override) : null };
}

// ---------------------------------------------------------------------------
// Small pieces

const KIND_LABEL: Record<ProgrammeItem["kind"], string> = {
  live: "Live from the Jalsa Gah",
  studio: "Studio",
  prayer: "Prayer",
  break: "Break",
  test: "Test broadcast",
};

function TimeRange({ start, end }: { start: number; end: number }) {
  const local = formatLocal(start);
  return (
    <span className="time-range">
      {formatWAT(start)} – {formatWAT(end)} {TZ_LABEL}
      {local && <span className="time-local"> · {local} your time</span>}
    </span>
  );
}

function Credits({ credits }: { credits?: Credit[] }) {
  if (!credits?.length) return null;
  return (
    <ul className="credits">
      {credits.map((c) => (
        <li key={c.role}>
          <span className="credit-role">{c.role}:</span> {c.names.join(", ")}
        </li>
      ))}
    </ul>
  );
}

function Title({ entry }: { entry: { title: string; arabic?: string; topic?: string } }) {
  return (
    <>
      <span className="prog-title">{entry.title}</span>
      {entry.arabic && (
        <span className="prog-arabic" lang="ar" dir="rtl">
          {entry.arabic}
        </span>
      )}
      {entry.topic && <span className="prog-topic">{entry.topic}</span>}
    </>
  );
}

// ---------------------------------------------------------------------------
// Now & next

function NowNext({ now, state }: { now: number; state: NowState }) {
  const { current, currentSegment, next, nextSegment, manual } = state;

  if (state.phase === "after") {
    return (
      <section className="now-card ended" aria-label="Programme status">
        <p className="now-label">Jalsa Salana 2026 has ended</p>
        <p className="now-title">Fi &lsquo;Amanillah</p>
        <p className="now-meta">May Allah the Almighty grant everyone journey mercies.</p>
      </section>
    );
  }

  // Off air until the next day's broadcast (e.g. after lights out).
  const offAirLong =
    !current && !!next && now >= JALSA_START_MS && next.startMs - now > LONG_GAP_MS;
  const nextDay = next ? PROGRAMME.find((d) => d.date === next.date) : undefined;

  return (
    <section className="now-next" aria-label="Now and next">
      {now < JALSA_START_MS && !manual && (
        <div className="countdown">
          <p className="countdown-label">{EVENT_NAME} begins in</p>
          <Countdown target={JALSA_START_MS} />
          <p className="countdown-meta">Friday 18 – Sunday 20 December 2026 · {EVENT_THEME}</p>
        </div>
      )}

      {offAirLong && next && (
        <div className="countdown">
          <p className="countdown-label">Off air · Jalsa Radio is back in</p>
          <Countdown target={next.startMs} />
          <p className="countdown-meta">
            {nextDay && `${nextDay.label}, ${nextDay.weekday} · `}
            {formatWAT(next.startMs)} {TZ_LABEL} · {next.title}
          </p>
        </div>
      )}

      {current ? (
        <div className={`now-card kind-${current.kind}`}>
          <p className="now-label">
            <span className="on-air-dot" aria-hidden /> On air now · {KIND_LABEL[current.kind]}
          </p>
          <p className="now-title">
            <Title entry={current} />
          </p>
          {currentSegment && (
            <div className="now-segment">
              <span className="now-segment-label">Now:</span> <Title entry={currentSegment} />
              <Credits credits={currentSegment.credits} />
            </div>
          )}
          {!currentSegment && <Credits credits={current.credits} />}
          {manual ? (
            <p className="now-meta">Updated live by the studio</p>
          ) : (
            <>
              <div
                className="progress"
                role="progressbar"
                aria-label="Progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(
                  ((now - current.startMs) / (current.endMs - current.startMs)) * 100,
                )}
              >
                <span
                  style={{
                    width: `${Math.min(100, ((now - current.startMs) / (current.endMs - current.startMs)) * 100)}%`,
                  }}
                />
              </div>
              <p className="now-meta">
                <TimeRange start={current.startMs} end={current.endMs} /> · scheduled to end
                in about {formatDuration(current.endMs - now)}
              </p>
            </>
          )}
        </div>
      ) : (
        now >= JALSA_START_MS &&
        !offAirLong && (
          <div className="now-card idle">
            <p className="now-label">Between programmes</p>
            <p className="now-meta">
              {next ? (
                <>
                  {next.title} starts in <ShortCountdown target={next.startMs} />. Keep
                  listening.
                </>
              ) : (
                "Jalsa Radio is back shortly. Keep listening."
              )}
            </p>
          </div>
        )
      )}

      {(nextSegment || next) && !offAirLong && (
        <div className="next-card">
          <p className="now-label">Up next</p>
          {nextSegment && current && (
            <p className="next-line">
              <Title entry={nextSegment} />
              <span className="next-time">
                {/* a start time already passed (session running late) would mislead */}
                {nextSegment.startMs > now && `${formatWAT(nextSegment.startMs)} WAT · `}
                in this session
              </span>
            </p>
          )}
          {next && (
            <p className="next-line">
              <Title entry={next} />
              {!next.untimed && (
                <span className="next-time">
                  {next.startMs > now
                    ? `${formatWAT(next.startMs)} WAT · in ${formatDuration(next.startMs - now)}`
                    : "After this"}
                  {next.kind === "live" && " · Live from the Jalsa Gah"}
                </span>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Full schedule

function itemStatus(item: ProgrammeItem, now: number, state: NowState) {
  if (state.current?.id === item.id) return "live";
  if (item.parallel && item.startMs <= now && now < item.endMs) return "now";
  if (state.next?.id === item.id) return "next";
  if (item.endMs <= now) return "ended";
  return "later";
}

const STATUS_LABEL = {
  live: "On air",
  now: "Happening now",
  next: "Up next",
  ended: "Ended",
  later: "",
} as const;

function SegmentList({ segments, current }: { segments: Segment[]; current: Segment | null }) {
  return (
    <ol className="segments">
      {segments.map((s) => (
        <li key={s.id} className={current?.id === s.id ? "segment current" : "segment"}>
          <span className="segment-time">{formatWAT(s.startMs)}</span>
          <div>
            <Title entry={s} />
            <Credits credits={s.credits} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Schedule({ now, state }: { now: number; state: NowState }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const dayIndex = picked ?? defaultDayIndex(now);
  const day = PROGRAMME[dayIndex];
  // On a day in progress, fold away what has ended so "now" is near the top.
  const isToday = dayIndex === defaultDayIndex(now) && now >= day.items[0].startMs;
  const earlier = isToday
    ? day.items.filter((it) => itemStatus(it, now, state) === "ended")
    : [];
  const visible =
    showEarlier || earlier.length < 2 ? day.items : day.items.filter((it) => !earlier.includes(it));
  const showLocal = formatLocal(day.items[0].startMs) !== null;

  return (
    <section className="schedule" aria-labelledby="schedule-heading">
      <h2 id="schedule-heading" className="schedule-heading">
        Programme
      </h2>
      <p className="schedule-note">
        All times are <strong>{TZ_LABEL}</strong>, Nigeria time
        {showLocal && ", with your local time beside them"}. Live sessions may run over.
      </p>

      <div className="day-tabs" role="tablist" aria-label="Programme days">
        {PROGRAMME.map((d, i) => (
          <button
            key={d.date}
            role="tab"
            aria-selected={i === dayIndex}
            className={i === dayIndex ? "day-tab active" : "day-tab"}
            onClick={() => {
              setPicked(i);
              setShowEarlier(false);
            }}
          >
            <span className="day-tab-label">{d.label}</span>
            <span className="day-tab-date">
              {d.weekday.slice(0, 3)} {Number(d.date.slice(8))} Dec
            </span>
          </button>
        ))}
      </div>

      {earlier.length >= 2 && (
        <button className="show-earlier" onClick={() => setShowEarlier((v) => !v)}>
          {showEarlier
            ? "Hide earlier programmes"
            : `Show ${earlier.length} earlier programmes`}
        </button>
      )}

      <ol className="schedule-list" role="tabpanel" aria-label={`${day.weekday} programme`}>
        {visible.map((item) => {
          const status = itemStatus(item, now, state);
          const body = (
            <>
              <span className="item-time">
                {!item.untimed && (
                  <>
                    <span>{formatWAT(item.startMs)}</span>
                    {showLocal && <span className="time-local">{formatLocal(item.startMs)}</span>}
                  </>
                )}
              </span>
              <span className="item-body">
                <span className="item-badges">
                  {STATUS_LABEL[status] && (
                    <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>
                  )}
                  {item.parallel ? (
                    <span className="badge badge-kind">At the Jalsa Gah</span>
                  ) : (
                    item.kind === "live" && <span className="badge badge-kind">Live event</span>
                  )}
                  {item.kind === "prayer" && <span className="badge badge-prayer">Prayer</span>}
                </span>
                <Title entry={item} />
                {item.note && <span className="prog-topic">{item.note}</span>}
                {/* a list isn't allowed inside <summary> */}
                {!item.segments.length && <Credits credits={item.credits} />}
              </span>
            </>
          );
          return (
            <li key={item.id} className={`schedule-item kind-${item.kind} status-${status}`}>
              {item.segments.length ? (
                <details open={status === "live" || undefined}>
                  <summary>
                    {body}
                    <span className="expand-hint" aria-hidden>
                      ▾
                    </span>
                  </summary>
                  <SegmentList
                    segments={item.segments}
                    current={status === "live" ? state.currentSegment : null}
                  />
                </details>
              ) : (
                <div className="item-row">{body}</div>
              )}
            </li>
          );
        })}
      </ol>

      <p className="fm-note">
        Near the Jalsa Gah? Tune in on FM:{" "}
        {FM_FREQUENCIES.map((f) => `${f.language} ${f.mhz}`).join(" · ")} MHz
      </p>
    </section>
  );
}

export default function ProgrammeGuide({ now, state }: { now: number; state: NowState | null }) {
  if (!state) return <div className="programme-placeholder" aria-hidden />;
  return (
    <div className="programme">
      <NowNext now={now} state={state} />
      <Schedule now={now} state={state} />
    </div>
  );
}
