import { createHmac, timingSafeEqual } from "crypto";
import type { Role } from "@/generated/prisma";
import { getAuthSecret } from "@/lib/auth-env";

/**
 * A class pass ties one browser tab to the account it joined a class with.
 *
 * Sign-in cookies are shared by every tab. If someone signs in as another
 * account in a second tab (or signs out), the class tab kept its video but
 * every class action (closing the board, tools, chat checks) suddenly ran as
 * the other account and failed with "Enter your name to join this meeting".
 * The tab now sends its pass with each class request instead.
 */

export const CLASS_PASS_HEADER = "x-ztl-class-pass";
const LIFETIME_MS = 12 * 60 * 60 * 1000;

export type ClassPass = {
  roomId: string;
  userId: string;
  role: string;
  name: string | null;
  exp: number;
};

function key() {
  const secret = getAuthSecret();
  return secret ? `class-pass:${secret}` : null;
}

function sign(body: string, secret: string) {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function signClassPass(input: Omit<ClassPass, "exp">, now = Date.now()): string | null {
  const secret = key();
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify({ ...input, exp: now + LIFETIME_MS })).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function verifyClassPass(token: string | null | undefined, roomId: string, now = Date.now()): ClassPass | null {
  const secret = key();
  if (!secret || !token || token.length > 2000) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const pass = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ClassPass;
    if (pass.roomId !== roomId || typeof pass.userId !== "string" || typeof pass.role !== "string") return null;
    if (typeof pass.exp !== "number" || pass.exp < now) return null;
    return pass;
  } catch {
    return null;
  }
}

/** The pass a class request carries, if any and if valid for this room. */
export function readClassPass(request: Request, roomId: string) {
  return verifyClassPass(request.headers.get(CLASS_PASS_HEADER), roomId);
}

/**
 * The signed-in user for a class request: the tab's pass when it has one,
 * otherwise the sign-in cookie. Shaped like auth()'s session.
 */
export async function classAuth(request: Request, roomId: string) {
  const pass = readClassPass(request, roomId);
  if (pass) {
    return { user: { id: pass.userId, role: pass.role as Role, name: pass.name, email: null as string | null } };
  }
  const { auth } = await import("@/auth");
  const session = await auth();
  if (!session?.user?.id || !session.user.role) return null;
  return {
    user: {
      id: session.user.id,
      role: session.user.role as Role,
      name: session.user.name ?? null,
      email: session.user.email ?? null,
    },
  };
}
