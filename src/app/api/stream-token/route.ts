import { StreamClient } from "@stream-io/node-sdk";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TOKEN_TTL_SECONDS = 6 * 60 * 60;
// Matches ids made by src/lib/listener-id.ts: "listener-" + UUID
const LISTENER_ID = /^listener-[a-f0-9-]{36}$/;

let client: StreamClient | null = null;
function getClient() {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const secret = process.env.STREAM_API_SECRET;
  if (!apiKey || !secret) return null;
  client ??= new StreamClient(apiKey, secret);
  return client;
}

/**
 * POST { userId } → { token }
 * Issues a short-lived token scoped to the one livestream call, as a viewer.
 */
export async function POST(request: Request) {
  const stream = getClient();
  const callId = process.env.NEXT_PUBLIC_STREAM_CALL_ID;
  if (!stream || !callId) {
    return NextResponse.json({ error: "Server not configured" }, { status: 500 });
  }

  const body: unknown = await request.json().catch(() => null);
  const userId =
    body && typeof body === "object" && "userId" in body ? body.userId : undefined;
  if (typeof userId !== "string" || !LISTENER_ID.test(userId)) {
    return NextResponse.json({ error: "Invalid userId" }, { status: 400 });
  }

  const token = stream.generateCallToken({
    user_id: userId,
    role: "viewer",
    call_cids: [`livestream:${callId}`],
    validity_in_seconds: TOKEN_TTL_SECONDS,
  });

  return NextResponse.json(
    { token },
    { headers: { "Cache-Control": "no-store" } },
  );
}
