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
 */

async function readOverride(): Promise<{ override: OnAirOverride; custom: Record<string, unknown> }> {
  const call = getRadioCall();
  if (!call) throw new Error("not configured");
  const res = await call.get();
  const custom = (res.call.custom ?? {}) as Record<string, unknown>;
  const raw = custom.onAir as { id?: unknown; setAt?: unknown } | null | undefined;
  const override =
    raw && typeof raw.id === "string" && typeof raw.setAt === "number" && findById(raw.id)
      ? { id: raw.id, setAt: raw.setAt }
      : null;
  return { override, custom };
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
    const { override, custom } = await readOverride();
    if (body && "id" in body) {
      const id = body.id;
      if (id !== null && (typeof id !== "string" || !findById(id))) {
        return NextResponse.json({ error: "Unknown programme item" }, { status: 400, headers: noStore });
      }
      const next: OnAirOverride = id === null ? null : { id, setAt: Date.now() };
      await getRadioCall()!.update({ custom: { ...custom, onAir: next } });
      return NextResponse.json({ override: next }, { headers: noStore });
    }
    return NextResponse.json({ override }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Couldn't reach Stream. Try again." }, { status: 502, headers: noStore });
  }
}
