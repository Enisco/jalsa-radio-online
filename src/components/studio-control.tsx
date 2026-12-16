"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Audience } from "../app/api/on-air/route";
import {
  PROGRAMME,
  TZ_LABEL,
  defaultDayIndex,
  findById,
  formatWAT,
  getNowState,
  type OnAirOverride,
} from "../lib/programme";

const PASSWORD_KEY = "jalsa-radio:studio-password";

// Bumped by every sign-in or on-air change, so a background refresh that
// started earlier can't overwrite the newer state with an older one.
// (Module-level: there is only one studio panel on the page.)
let changeCount = 0;
const REFRESH_MS = 15_000;

const noSubscribe = () => () => {};
const clock = () => Math.floor(Date.now() / 15_000) * 15_000;
function subscribeClock(cb: () => void) {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
}

class StudioError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function send(password: string, id?: string | null) {
  const res = await fetch("/api/on-air", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(id === undefined ? { password } : { password, id }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    override?: OnAirOverride;
    audience?: Audience;
    error?: string;
  };
  if (!res.ok) throw new StudioError(data.error ?? "Something went wrong", res.status);
  return { override: data.override ?? null, audience: data.audience ?? null };
}

export default function StudioControl() {
  const saved = useSyncExternalStore(
    noSubscribe,
    () => sessionStorage.getItem(PASSWORD_KEY),
    () => null,
  );
  const now = useSyncExternalStore(subscribeClock, clock, () => 0);
  const [password, setPassword] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [override, setOverride] = useState<OnAirOverride>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [audience, setAudience] = useState<Audience | null>(null);
  const run = async (pw: string, id?: string | null) => {
    changeCount += 1;
    setBusy(true);
    setError(null);
    try {
      const next = await send(pw, id);
      setOverride(next.override);
      setAudience(next.audience);
      setPassword(pw);
      sessionStorage.setItem(PASSWORD_KEY, pw);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      // Wrong password (or it was changed): back to sign-in.
      if (id === undefined || (e instanceof StudioError && e.status === 401)) {
        setPassword(null);
        sessionStorage.removeItem(PASSWORD_KEY);
      }
    } finally {
      setBusy(false);
    }
  };

  // While signed in: refresh the listener count (and the on-air state, in
  // case someone else changed it) every 15 seconds.
  useEffect(() => {
    if (!password) return;
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      const startedAt = changeCount;
      send(password)
        .then((r) => {
          if (cancelled || changeCount !== startedAt) return;
          setOverride(r.override);
          setAudience(r.audience);
        })
        .catch((e) => {
          if (cancelled) return;
          if (e instanceof StudioError && e.status === 401) {
            setPassword(null);
            sessionStorage.removeItem(PASSWORD_KEY);
          }
        });
    };
    const t = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [password]);

  if (!password) {
    return (
      <main className="studio">
        <h1 className="studio-heading">Jalsa Radio · Studio control</h1>
        <form
          className="studio-login"
          onSubmit={(e) => {
            e.preventDefault();
            run(input);
          }}
        >
          <label htmlFor="studio-password">Studio password</label>
          <input
            id="studio-password"
            type="password"
            autoComplete="current-password"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            required
          />
          <button className="play-button" type="submit" disabled={busy}>
            {busy ? "Checking..." : "Sign in"}
          </button>
          {saved && !busy && (
            <button type="button" className="studio-link" onClick={() => run(saved)}>
              Continue with saved password
            </button>
          )}
          {error && <p className="studio-error">{error}</p>}
        </form>
      </main>
    );
  }

  const state = now ? getNowState(now, override) : null;
  const forced = override ? findById(override.id) : null;
  const dayIndex = picked ?? (now ? defaultDayIndex(now) : 0);
  const day = PROGRAMME[dayIndex];

  const setOnAir = (id: string | null) => run(password, id);

  return (
    <main className="studio">
      <h1 className="studio-heading">Jalsa Radio · Studio control</h1>

      <section className="studio-audience" aria-live="polite">
        <span className="studio-audience-number">{audience ? audience.listeners : "–"}</span>
        <span className="studio-audience-label">
          {audience?.listeners === 1 ? "person listening now" : "people listening now"}
          <span className="studio-audience-meta">
            {audience &&
              (audience.live ? "Broadcast is live" : "Broadcast is not live (OBS not connected)")}
            {audience && audience.connections > audience.listeners &&
              ` · ${audience.connections} connections`}
            {" · updates every 15 s"}
          </span>
        </span>
      </section>

      <section className="studio-status">
        {forced ? (
          <>
            <p className="now-label">Set by the studio</p>
            <p className="now-title">{forced.segment?.title ?? forced.item.title}</p>
            {forced.segment && <p className="now-meta">in {forced.item.title}</p>}
            <p className="now-meta">
              Since {formatWAT(override!.setAt)} {TZ_LABEL}. Clears itself after 3 hours.
            </p>
            <button className="stop-button" disabled={busy} onClick={() => setOnAir(null)}>
              Back to schedule
            </button>
          </>
        ) : (
          <>
            <p className="now-label">Following the schedule</p>
            <p className="now-title">
              {state?.currentSegment?.title ?? state?.current?.title ?? "Nothing scheduled now"}
            </p>
            <p className="now-meta">
              If a session runs late or starts early, tap “Set on air” on what is
              actually playing.
            </p>
          </>
        )}
        {error && <p className="studio-error">{error}</p>}
        <p className="now-meta">Listeners see changes within about a minute.</p>
      </section>

      <p className="schedule-note">All times are {TZ_LABEL}.</p>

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

      <ol className="studio-list">
        {day.items.map((item) => {
          const rows = [
            { id: item.id, start: item.untimed ? null : item.startMs, title: item.title, child: false },
            ...item.segments.map((s) => ({ id: s.id, start: s.startMs as number | null, title: s.title, child: true })),
          ];
          return rows.map((r) => {
            const active = state?.currentSegment?.id === r.id || (!r.child && state?.current?.id === r.id);
            return (
              <li key={r.id} className={`studio-row${r.child ? " child" : ""}${active ? " active" : ""}`}>
                <span className="segment-time">{r.start !== null && formatWAT(r.start)}</span>
                <span className="studio-row-title">{r.title}</span>
                <button
                  className="studio-set"
                  disabled={busy || override?.id === r.id}
                  onClick={() => setOnAir(r.id)}
                >
                  {override?.id === r.id ? "On air" : "Set on air"}
                </button>
              </li>
            );
          });
        })}
      </ol>
    </main>
  );
}
