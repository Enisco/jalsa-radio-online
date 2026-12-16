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
const OVERRIDE_POLL_MS = 30_000;
// Jalsa itself starts with Day 1 (the first day is test transmissions).
const JALSA_START_MS = PROGRAMME[1].items[0].startMs;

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
const clockSnapshot = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;

export function useProgrammeNow(): { now: number; state: NowState | null } {
  const now = useSyncExternalStore(subscribeClock, clockSnapshot, () => 0);
  const [override, setOverride] = useState<OnAirOverride>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/on-air")
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { override: OnAirOverride } | null) => {
          if (!cancelled && data) setOverride(data.override);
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
  }, []);

  return { now, state: now ? getNowState(now, override) : null };
}

// ---------------------------------------------------------------------------
// Small pieces

const KIND_LABEL: Record<ProgrammeItem["kind"], string> = {
  live: "Live from the Jalsa Gah",
  studio: "Studio",
  prayer: "Prayer",
  break: "Break",
  test: "Test transmission",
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

  return (
    <section className="now-next" aria-label="Now and next">
      {now < JALSA_START_MS && !manual && (
        <div className="countdown">
          <p className="countdown-label">{EVENT_NAME} begins in</p>
          <p className="countdown-value">{formatDuration(JALSA_START_MS - now)}</p>
          <p className="countdown-meta">Friday 18 – Sunday 20 December 2026 · {EVENT_THEME}</p>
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
        now >= JALSA_START_MS && (
          <div className="now-card idle">
            {next && next.startMs - now > 60 * 60_000 ? (
              <>
                <p className="now-label">Off air</p>
                <p className="now-meta">
                  Jalsa Radio is back at {formatWAT(next.startMs)} {TZ_LABEL}.
                </p>
              </>
            ) : (
              <>
                <p className="now-label">Between programmes</p>
                <p className="now-meta">Jalsa Radio is back shortly. Keep listening.</p>
              </>
            )}
          </div>
        )
      )}

      {(nextSegment || next) && (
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
  const dayIndex = picked ?? defaultDayIndex(now);
  const day = PROGRAMME[dayIndex];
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
            onClick={() => setPicked(i)}
          >
            <span className="day-tab-label">{d.label}</span>
            <span className="day-tab-date">
              {d.weekday.slice(0, 3)} {Number(d.date.slice(8))} Dec
            </span>
          </button>
        ))}
      </div>

      <ol className="schedule-list" role="tabpanel" aria-label={`${day.weekday} programme`}>
        {day.items.map((item) => {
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
