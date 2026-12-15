const STORAGE_KEY = "jalsa-radio:listener-id";

// crypto.randomUUID only exists on https/localhost; getRandomValues works everywhere.
function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Stable per-browser listener id. Reusing it across visits keeps one Stream
 * user per listener instead of a new one on every play.
 */
export function getListenerId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
    const id = `listener-${uuid()}`;
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // Private mode / storage blocked: fall back to a per-session id.
    return `listener-${uuid()}`;
  }
}

export async function fetchStreamToken(userId: string): Promise<string> {
  const res = await fetch("/api/stream-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) throw new Error(`Token request failed: ${res.status}`);
  const { token } = (await res.json()) as { token: string };
  return token;
}
