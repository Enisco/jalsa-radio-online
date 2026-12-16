import { StreamClient } from "@stream-io/node-sdk";

let client: StreamClient | null = null;

/** Server-side Stream client (uses the secret). null if not configured. */
export function getStreamClient(): StreamClient | null {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const secret = process.env.STREAM_API_SECRET;
  if (!apiKey || !secret) return null;
  client ??= new StreamClient(apiKey, secret);
  return client;
}

/** The radio's livestream call, or null if not configured. */
export function getRadioCall() {
  const stream = getStreamClient();
  const callId = process.env.NEXT_PUBLIC_STREAM_CALL_ID;
  if (!stream || !callId) return null;
  return stream.video.call("livestream", callId);
}
