import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";

/**
 * Classroom state that every server instance must agree on. Vercel runs many
 * instances at once, so state kept in one instance's memory flips between
 * answers as requests land on different instances. This keeps it in Postgres
 * and updates it with a version check, so two writes never overwrite each other.
 */

export type LiveState<T> = { data: T; version: number };

/** Thrown when the table does not exist yet (schema not pushed). */
export class LiveStateUnavailable extends Error {}

function isMissingTable(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2021" || error.code === "P2022")
  );
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function guard<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (isMissingTable(error)) throw new LiveStateUnavailable("ClassroomLiveState table is missing");
    throw error;
  }
}

export async function readLiveState<T>(key: string): Promise<LiveState<T> | null> {
  const row = await guard(() =>
    prisma.classroomLiveState.findUnique({ where: { key }, select: { data: true, version: true } })
  );
  if (!row) return null;
  return { data: row.data as unknown as T, version: row.version };
}

/**
 * Apply `change` to the stored value. `change` returns the same object to mean
 * "no change". Retries when another instance wrote first.
 */
export async function updateLiveState<T>(
  key: string,
  empty: () => T,
  change: (current: T) => T | Promise<T>,
  attempts = 6
): Promise<LiveState<T>> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const stored = await readLiveState<T>(key);
    const current = stored?.data ?? empty();
    const next = await change(current);
    if (next === current) return stored ?? { data: current, version: 0 };

    const json = next as unknown as Prisma.InputJsonValue;
    if (!stored) {
      try {
        await guard(() => prisma.classroomLiveState.create({ data: { key, data: json, version: 1 } }));
        return { data: next, version: 1 };
      } catch (error) {
        if (isUniqueViolation(error)) continue;
        throw error;
      }
    }

    const updated = await guard(() =>
      prisma.classroomLiveState.updateMany({
        where: { key, version: stored.version },
        data: { data: json, version: stored.version + 1 },
      })
    );
    if (updated.count === 1) return { data: next, version: stored.version + 1 };
    await new Promise((resolve) => setTimeout(resolve, 15 + Math.random() * 40 * (attempt + 1)));
  }
  throw new Error("The classroom is busy. Try again.");
}

export async function deleteLiveState(key: string) {
  await guard(() => prisma.classroomLiveState.deleteMany({ where: { key } }));
}
