import { cacheDel, cacheGet, cacheSet } from "@/lib/redis";
import {
  emptyFloor,
  reduceFloor,
  type FloorAction,
  type FloorState,
} from "@/lib/classroom-floor";
import {
  deleteLiveState,
  LiveStateUnavailable,
  readLiveState,
  updateLiveState,
} from "@/lib/live-state-store";

/** Floor state plus a number that only goes up, so browsers can ignore stale answers. */
export type VersionedFloor = FloorState & { version: number };

const TTL_SECONDS = 60 * 60 * 8;

const globalStore = globalThis as unknown as {
  __ztlFloor?: Map<string, FloorState>;
  __ztlFloorFallbackWarned?: boolean;
};

const floors = globalStore.__ztlFloor ?? new Map<string, FloorState>();
globalStore.__ztlFloor = floors;

const writeChains = new Map<string, Promise<void>>();

function liveKey(roomId: string) {
  return `floor:${roomId}`;
}

function cacheKey(roomId: string) {
  return `floor:${roomId}`;
}

function normalize(value: unknown): FloorState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<FloorState>;
  if (!Array.isArray(raw.requests)) return null;
  return {
    screen: raw.screen?.identity ? raw.screen : null,
    board: raw.board?.identity ? raw.board : null,
    requests: raw.requests.filter(
      (request) =>
        request &&
        (request.kind === "screen" || request.kind === "board") &&
        typeof request.identity === "string" &&
        typeof request.id === "string"
    ),
    boardOpen: raw.boardOpen === true,
  };
}

function warnFallback() {
  if (globalStore.__ztlFloorFallbackWarned) return;
  globalStore.__ztlFloorFallbackWarned = true;
  console.warn(
    "[ztl] ClassroomLiveState table is missing. Run `npx prisma db push`. Until then classroom permissions are kept per server and can flicker."
  );
}

/* Fallback for a database without the ClassroomLiveState table. */
async function readFallback(roomId: string): Promise<FloorState> {
  const cached = normalize(await cacheGet<unknown>(cacheKey(roomId)));
  if (cached) {
    floors.set(roomId, cached);
    return cached;
  }
  const local = floors.get(roomId);
  if (local) return local;
  const empty = emptyFloor();
  floors.set(roomId, empty);
  return empty;
}

function changeFallback(
  roomId: string,
  action: FloorAction,
  beforePublish?: (previous: FloorState, next: FloorState) => Promise<void>
): Promise<FloorState> {
  const previousWrite = writeChains.get(roomId) ?? Promise.resolve();
  const run = previousWrite.then(async () => {
    const previous = await readFallback(roomId);
    const next = reduceFloor(previous, action);
    if (next === previous) return previous;
    await beforePublish?.(previous, next);
    floors.set(roomId, next);
    await cacheSet(cacheKey(roomId), next, TTL_SECONDS);
    return next;
  });
  writeChains.set(
    roomId,
    run.then(
      () => undefined,
      () => undefined
    )
  );
  return run;
}

export async function readFloorVersioned(roomId: string): Promise<VersionedFloor> {
  try {
    const stored = await readLiveState<FloorState>(liveKey(roomId));
    const floor = (stored && normalize(stored.data)) ?? emptyFloor();
    return { ...floor, version: stored?.version ?? 0 };
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
    warnFallback();
    return { ...(await readFallback(roomId)), version: -1 };
  }
}

export async function readFloor(roomId: string): Promise<FloorState> {
  const { version: _version, ...floor } = await readFloorVersioned(roomId);
  void _version;
  return floor;
}

export async function changeFloor(
  roomId: string,
  action: FloorAction,
  beforePublish?: (previous: FloorState, next: FloorState) => Promise<void>
): Promise<VersionedFloor> {
  try {
    const result = await updateLiveState<FloorState>(liveKey(roomId), emptyFloor, async (stored) => {
      const previous = normalize(stored) ?? emptyFloor();
      const next = reduceFloor(previous, action);
      if (next === previous) return stored;
      await beforePublish?.(previous, next);
      return next;
    });
    return { ...(normalize(result.data) ?? emptyFloor()), version: result.version };
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
    warnFallback();
    return { ...(await changeFallback(roomId, action, beforePublish)), version: -1 };
  }
}

export async function clearFloor(roomId: string) {
  try {
    await deleteLiveState(liveKey(roomId));
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
  }
  const previous = writeChains.get(roomId) ?? Promise.resolve();
  await previous;
  floors.delete(roomId);
  writeChains.delete(roomId);
  await cacheDel(cacheKey(roomId));
}
