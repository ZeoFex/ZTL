import { cacheDel, cacheGet, cacheSet } from "@/lib/redis";
import {
  deleteLiveState,
  LiveStateUnavailable,
  readLiveState,
  updateLiveState,
} from "@/lib/live-state-store";
import {
  applyBoardOp,
  blankDocument,
  type BoardOp,
  type WhiteboardStroke,
} from "@/lib/whiteboard";

const TTL_SECONDS = 60 * 60 * 8;

export type BoardState = {
  pages: WhiteboardStroke[][];
  revision: number;
};

const globalStore = globalThis as unknown as {
  __ztlWhiteboard?: Map<string, BoardState>;
};

const boards = globalStore.__ztlWhiteboard ?? new Map<string, BoardState>();
globalStore.__ztlWhiteboard = boards;

const writeChains = new Map<string, Promise<void>>();

function cacheKey(roomId: string) {
  return `whiteboard:${roomId}`;
}

function normalizeCached(value: unknown): BoardState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { pages?: unknown; strokes?: unknown; revision?: unknown };
  if (typeof raw.revision !== "number") return null;
  if (Array.isArray(raw.pages) && raw.pages.every(Array.isArray)) {
    const pages = (raw.pages as WhiteboardStroke[][]).slice(0, 8);
    return { pages: pages.length > 0 ? pages : [[]], revision: raw.revision };
  }
  if (Array.isArray(raw.strokes)) {
    return { pages: [raw.strokes as WhiteboardStroke[]], revision: raw.revision };
  }
  return null;
}

async function readFallback(roomId: string): Promise<BoardState> {
  const local = boards.get(roomId);
  if (local) return local;

  const cached = normalizeCached(await cacheGet<unknown>(cacheKey(roomId)));
  if (cached) {
    boards.set(roomId, cached);
    return cached;
  }

  const empty = { pages: blankDocument().pages, revision: 0 };
  boards.set(roomId, empty);
  return empty;
}

function mutateFallback(roomId: string, op: BoardOp): Promise<BoardState> {
  const previous = writeChains.get(roomId) ?? Promise.resolve();
  const run = previous.then(async () => {
    const current = await readFallback(roomId);
    const nextDoc = applyBoardOp(
      { pages: current.pages, activePage: 0 },
      op
    );
    const next: BoardState = {
      pages: nextDoc.pages,
      revision: current.revision + 1,
    };
    boards.set(roomId, next);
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

type StoredBoard = { pages: WhiteboardStroke[][] };

function liveKey(roomId: string) {
  return `board:${roomId}`;
}

function storedPages(value: unknown): WhiteboardStroke[][] {
  return normalizeCached({ ...(value as object), revision: 0 })?.pages ?? blankDocument().pages;
}

/**
 * The board is kept in the database so every server instance returns the same
 * pages. Falls back to memory/Redis only when the table has not been created.
 */
export async function readBoard(roomId: string): Promise<BoardState> {
  try {
    const stored = await readLiveState<StoredBoard>(liveKey(roomId));
    if (!stored) return { pages: blankDocument().pages, revision: 0 };
    return { pages: storedPages(stored.data), revision: stored.version };
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
    return readFallback(roomId);
  }
}

export async function mutateBoard(roomId: string, op: BoardOp): Promise<BoardState> {
  try {
    const result = await updateLiveState<StoredBoard>(
      liveKey(roomId),
      () => ({ pages: blankDocument().pages }),
      (current) => {
        const pages = storedPages(current);
        const next = applyBoardOp({ pages, activePage: 0 }, op);
        return { pages: next.pages };
      }
    );
    return { pages: storedPages(result.data), revision: result.version };
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
    return mutateFallback(roomId, op);
  }
}

export async function clearWhiteboard(roomId: string): Promise<void> {
  try {
    await deleteLiveState(liveKey(roomId));
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
  }
  const previous = writeChains.get(roomId) ?? Promise.resolve();
  await previous;
  boards.delete(roomId);
  writeChains.delete(roomId);
  await cacheDel(cacheKey(roomId));
}
