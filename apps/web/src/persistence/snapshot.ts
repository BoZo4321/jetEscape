import { DEFAULT_CONTENT, parseRunState, type GameContent, type RunState } from "@jetescape/shared";

/**
 * Run snapshot on the phone (localStorage), so a reload or an evicted tab can continue the run.
 * Every storage call is guarded: when storage is missing or full (private mode), nothing is
 * saved and the game simply goes on without it.
 */
export const SNAPSHOT_KEY = "bb_run";
const FORMAT = 1;

export interface SnapshotStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Snapshot {
  state: RunState;
  /** Epoch ms of the last save: the moment the game was (at the latest) closed. */
  savedAt: number;
}

export interface SnapshotStore {
  /** Saves the run; false when storage is not available (the game continues anyway). */
  save(state: RunState, savedAt: number): boolean;
  /** The stored run if it is valid for this content version; a corrupt or outdated one is removed. */
  load(): Snapshot | null;
  clear(): void;
}

/** Only runs between the intro and the results are worth continuing. */
export function isResumable(state: RunState): boolean {
  return state.phase !== "intro" && state.phase !== "results";
}

/**
 * A stored run can only be continued in the event it started in: after a reset-event the
 * server would reject its result, so the player is offered only a new game.
 */
export function canContinue(snapshot: Snapshot, activeEventId: string): boolean {
  return snapshot.state.eventId === activeEventId;
}

export function createSnapshotStore(storage: SnapshotStorage | null, content: GameContent = DEFAULT_CONTENT): SnapshotStore {
  const clear = (): void => {
    try {
      storage?.removeItem(SNAPSHOT_KEY);
    } catch {
      // nothing stored, or storage unavailable
    }
  };
  return {
    save(state, savedAt) {
      if (!storage) return false;
      try {
        storage.setItem(SNAPSHOT_KEY, JSON.stringify({ format: FORMAT, savedAt, state }));
        return true;
      } catch {
        return false; // quota 0 in private mode, storage disabled, ...
      }
    },
    load() {
      let raw: string | null;
      try {
        raw = storage?.getItem(SNAPSHOT_KEY) ?? null;
      } catch {
        return null;
      }
      if (raw === null) return null;
      try {
        const data: unknown = JSON.parse(raw);
        if (typeof data !== "object" || data === null) throw new Error("not an object");
        const { format, savedAt, state } = data as Record<string, unknown>;
        if (format !== FORMAT || typeof savedAt !== "number" || !Number.isFinite(savedAt)) throw new Error("bad format");
        const parsed = parseRunState(state, content);
        if (!parsed.ok) throw new Error(parsed.reason);
        return { state: parsed.state, savedAt };
      } catch {
        clear(); // corrupt, or from an older content version: start fresh
        return null;
      }
    },
    clear,
  };
}

/** localStorage, or null when the browser does not allow it (even reading it can throw). */
export function browserStorage(): SnapshotStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
