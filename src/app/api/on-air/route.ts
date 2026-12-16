import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { findById, type OnAirOverride } from "../../../lib/programme";
import { getRadioCall } from "../../../lib/stream-server";

export const dynamic = "force-dynamic";

/**
 * The studio's "now on air" override lives in the livestream call's custom
 * data, so it needs no database.
 *
 * GET → { override }        (public, cached briefly at the edge)
 * POST { password, id? }    id: item/segment id, null to go back to the clock,
 *                           omitted to only check the password.
 *                           Answers { override, audience } (studio only).
 */

export type Audience = {
  listeners: number; // distinct listeners connected right now
  connections: number; // listener connections (one person may have two tabs)
  live: boolean; // live, and the broadcaster (OBS) is connected
};

async function readOverride(): Promise<{
  override: OnAirOverride;
  custom: Record<string, unknown>;
  audience: Audience;
}> {
  const call = getRadioCall();
  if (!call) throw new Error("not configured");
  const res = await call.get();
  const custom = (res.call.custom ?? {}) as Record<string, unknown>;
  const raw = custom.onAir as { id?: unknown; setAt?: unknown } | null | undefined;
  const override =
    raw && typeof raw.id === "string" && typeof raw.setAt === "number" && findById(raw.id)
      ? { id: raw.id, setAt: raw.setAt }
      : null;

  // Listeners join as "listener-<uuid>" (src/lib/listener-id.ts); the
  // broadcaster (OBS) and anyone else is not counted.
  const session = res.call.session;
  const participants = session?.participants ?? [];
  const listenerSessions = participants.filter((p) => p.user.id.startsWith("listener-"));
  const others = participants.length - listenerSessions.length;
  // If Stream ever returns a shortened participant list, fall back to its
  // total count so the number isn't too low.
  const total =
    Object.values(session?.participants_count_by_role ?? {}).reduce((a, b) => a + b, 0) +
    (session?.anonymous_participant_count ?? 0);
  const connections = Math.max(listenerSessions.length, total - others);
  const listeners =
    connections > listenerSessions.length
      ? connections
      : new Set(listenerSessions.map((p) => p.user.id)).size;
  // The call stays "live" after a go-live even when OBS stops, so also
  // require a non-listener (the OBS broadcaster) to be connected.
  const live = !!session && !session.ended_at && !res.call.backstage && others > 0;
  const audience: Audience = { listeners, connections, live };

  return { override, custom, audience };
}

export async function GET() {
  try {
    const { override } = await readOverride();
    return NextResponse.json(
      { override },
      // Many listeners poll this: let Vercel's edge answer most of them.
      { headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=25" } },
    );
  } catch {
    return NextResponse.json({ override: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

const digest = (s: string) => createHash("sha256").update(s).digest();

function passwordOk(given: unknown): boolean {
  const expected = process.env.STUDIO_PASSWORD;
  if (!expected || typeof given !== "string") return false;
  return timingSafeEqual(digest(given), digest(expected));
}

export async function POST(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  if (!process.env.STUDIO_PASSWORD || !getRadioCall()) {
    return NextResponse.json({ error: "Studio controls are not configured" }, { status: 503, headers: noStore });
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown; id?: unknown } | null;
  if (!passwordOk(body?.password)) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    return NextResponse.json({ error: "Wrong password" }, { status: 401, headers: noStore });
  }

  try {
    const { override, custom, audience } = await readOverride();
    if (body && "id" in body) {
      const id = body.id;
      if (id !== null && (typeof id !== "string" || !findById(id))) {
        return NextResponse.json({ error: "Unknown programme item" }, { status: 400, headers: noStore });
      }
      const next: OnAirOverride = id === null ? null : { id, setAt: Date.now() };
      await getRadioCall()!.update({ custom: { ...custom, onAir: next } });
      return NextResponse.json({ override: next, audience }, { headers: noStore });
    }
    return NextResponse.json({ override, audience }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Couldn't reach Stream. Try again." }, { status: 502, headers: noStore });
  }
}
