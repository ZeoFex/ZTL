import {
  emptyActivity,
  normalizeActivity,
  reduceActivity,
  type ActivityAction,
  type ActivityState,
} from "@/lib/class-activity";
import {
  deleteLiveState,
  LiveStateUnavailable,
  readLiveState,
  updateLiveState,
} from "@/lib/live-state-store";

export type VersionedActivity = { state: ActivityState; version: number };

const globalStore = globalThis as unknown as { __ztlActivity?: Map<string, ActivityState> };
const fallback = globalStore.__ztlActivity ?? new Map<string, ActivityState>();
globalStore.__ztlActivity = fallback;

function key(roomId: string) {
  return `activity:${roomId}`;
}

export async function readActivity(roomId: string): Promise<VersionedActivity> {
  try {
    const stored = await readLiveState<ActivityState>(key(roomId));
    return { state: normalizeActivity(stored?.data), version: stored?.version ?? 0 };
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
    return { state: fallback.get(roomId) ?? emptyActivity(), version: -1 };
  }
}

/** Apply one action. Returns the state before and after, so callers can see what changed. */
export async function changeActivity(
  roomId: string,
  action: ActivityAction
): Promise<VersionedActivity & { previous: ActivityState }> {
  let previous = emptyActivity();
  try {
    const result = await updateLiveState<ActivityState>(key(roomId), emptyActivity, (stored) => {
      previous = normalizeActivity(stored);
      const next = reduceActivity(previous, action);
      return next === previous ? stored : next;
    });
    return { state: normalizeActivity(result.data), version: result.version, previous };
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
    previous = fallback.get(roomId) ?? emptyActivity();
    const next = reduceActivity(previous, action);
    fallback.set(roomId, next);
    return { state: next, version: -1, previous };
  }
}

export async function clearActivity(roomId: string) {
  fallback.delete(roomId);
  try {
    await deleteLiveState(key(roomId));
  } catch (error) {
    if (!(error instanceof LiveStateUnavailable)) throw error;
  }
}
