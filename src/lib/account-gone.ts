import { prisma } from "@/lib/prisma";

/**
 * Sessions are JWTs, so a deleted account's browser would stay signed in
 * until the token expires. auth() checks the account still exists (and was
 * not erased by an approved deletion), cached briefly per server instance.
 */
const CACHE_MS = 60_000;
const cache = new Map<string, { gone: boolean; at: number }>();

export function markAccountGone(userId: string) {
  cache.set(userId, { gone: true, at: Date.now() });
}

export async function isAccountGone(userId: string) {
  const hit = cache.get(userId);
  if (hit && (hit.gone || Date.now() - hit.at < CACHE_MS)) return hit.gone;
  let gone = false;
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    gone = !user || user.email.endsWith("@deleted.ztl.invalid");
  } catch {
    // Database trouble must not sign everyone out.
    gone = false;
  }
  if (cache.size > 5000) cache.clear();
  cache.set(userId, { gone, at: Date.now() });
  return gone;
}
