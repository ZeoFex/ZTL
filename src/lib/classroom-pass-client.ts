"use client";

/**
 * Browser side of the class pass (see classroom-pass.ts). Once a class page
 * has its pass, every request this tab makes to that class's API carries it,
 * so signing in or out in another tab cannot change who this tab is.
 */

const HEADER = "x-ztl-class-pass";
const passes = new Map<string, string>();
let latest: string | null = null;
let installed = false;

function passFor(url: string): string | null {
  let path: string;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    path = parsed.pathname;
  } catch {
    return null;
  }
  const match = path.match(/^\/api\/classroom\/([^/]+)/);
  if (match) return passes.get(decodeURIComponent(match[1])) ?? null;
  // The LiveKit token request names the room in its body; it belongs to the open class.
  if (path === "/api/livekit-token") return latest;
  return null;
}

export function rememberClassPass(roomId: string, pass: string | null | undefined) {
  if (typeof window === "undefined" || !roomId || !pass) return;
  passes.set(roomId, pass);
  latest = pass;
  if (installed) return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const token = passFor(url);
    if (!token) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(HEADER, token);
    return original(input, { ...init, headers });
  };
}
