import { currentEventId } from "../api/config";
import { TEST } from "./config";
import {
  DEFAULT_CONTENT,
  activeChallenge,
  activeTimeMs,
  createRunState,
  determineEnding,
  gameReducer,
  isComputerDone,
  isComputerUnlocked,
  isFinalRoom,
  isRoomDone,
  maxScoreUnits,
  systemClock,
  totalScoreUnits,
  type ChallengeDefinition,
  type Clock,
  type Computer,
  type GameAction,
  type GameContent,
  type RoomId,
  type RunState,
} from "@jetescape/shared";

export interface RunEnv {
  clock: Clock;
  random: () => number;
  newId: () => string;
  /** The active event, read each time a fresh run is created (it may arrive after app start). */
  eventId: string | (() => string);
  content?: GameContent;
  /** Enables test-only helpers (score override). */
  test?: boolean;
}

export interface RunStore {
  readonly state: RunState;
  readonly content: GameContent;
  dispatch(action: GameAction): boolean;
  reset(): void;
  /** Continues a run from a snapshot saved at `pausedAt` (dispatches RESUME). */
  restore(saved: RunState, pausedAt: number): void;
  /** Called after every change of the run state (for the snapshot). Returns an unsubscribe function. */
  subscribe(listener: (state: RunState) => void): () => void;
  /** Fresh run inside `room`. With skipEarlier, earlier rooms are passed with real SKIPs (test runs). */
  startAt(room: number, skipEarlier?: boolean): void;
  /** Score shown at the ending: the real total, or the test override. */
  scoreUnits(): number;
  maxUnits(): number;
  /** Test only: the ending and results use this score instead of the real total. null clears it. */
  setScoreOverride(units: number | null): boolean;
  /** True when the test score override is set: such runs are not sent to the server. */
  scoreOverridden(): boolean;
  activeMs(): number;
  activeChallenge(): ChallengeDefinition | undefined;
  computerFor(room: number, q: number): Computer | undefined;
  isComputerDone(room: number, q: number): boolean;
  isDoorOpen(room: number): boolean;
  isUnlocked(room: number, q: number): boolean;
  roomProgress(room: number): number;
}

export function roomIdAt(content: GameContent, room: number): RoomId | undefined {
  return content.roomOrder[room];
}

export function roomIndexOf(content: GameContent, id: RoomId): number {
  return content.roomOrder.indexOf(id);
}

export function computerAt(content: GameContent, room: number, q: number): Computer | undefined {
  const id = roomIdAt(content, room);
  if (id === undefined) return undefined;
  const inRoom = content.computers.filter((c) => c.room === id);
  if (q === -1) return inRoom.find((c) => c.stages.length === 0);
  return inRoom.find((c) => c.slot === q + 1 && c.stages.length > 0);
}

export function createRunStore(env: RunEnv): RunStore {
  const content = env.content ?? DEFAULT_CONTENT;
  const fresh = (): RunState =>
    createRunState(
      {
        runId: env.newId(),
        eventId: typeof env.eventId === "function" ? env.eventId() : env.eventId,
        sessionStartedAt: env.clock.now(),
      },
      content,
    );
  let state = fresh();
  let override: number | null = null;
  const listeners = new Set<(state: RunState) => void>();
  const notify = (): void => {
    for (const l of listeners) l(state);
  };
  const maxUnits = maxScoreUnits(content.challenges);
  const reduce = (action: GameAction): boolean => {
    const next = gameReducer(state, action, { clock: env.clock, random: env.random, content });
    if (next === state) return false;
    state = next;
    return true;
  };
  const skipRoom = (room: number): void => {
    for (const c of scored(room)) {
      if (!reduce({ type: "OPEN_COMPUTER", computerId: c.id })) continue;
      while (state.phase === "challenge-active") {
        reduce({ type: "SKIP" });
        reduce({ type: "CLOSE_FEEDBACK" });
      }
    }
    reduce({ type: "EXIT_ROOM" });
  };
  const scored = (room: number): Computer[] => {
    const id = roomIdAt(content, room);
    return content.computers.filter((c) => c.room === id && c.stages.length > 0);
  };
  return {
    get state() {
      return state;
    },
    content,
    dispatch(action) {
      if (!reduce(action)) return false;
      if (action.type === "REBOOT" && override !== null)
        state = { ...state, ending: determineEnding(override, maxUnits, state.frozenConfig.endings) };
      notify();
      return true;
    },
    reset() {
      state = fresh();
      override = null;
      notify();
    },
    restore(saved, pausedAt) {
      state = saved;
      override = null;
      reduce({ type: "RESUME", pausedAt });
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    startAt(room, skipEarlier = false) {
      state = fresh();
      override = null;
      const id = roomIdAt(content, room);
      if (room > 0 && id !== undefined) {
        if (skipEarlier) {
          reduce({ type: "START" });
          for (let r = 1; r < room; r++) skipRoom(r);
        } else state = { ...state, phase: "room-exploration", currentRoom: id };
      }
      notify();
    },
    scoreUnits() {
      return override ?? totalScoreUnits(Object.values(state.objectiveResults));
    },
    maxUnits() {
      return maxUnits;
    },
    scoreOverridden() {
      return override !== null;
    },
    setScoreOverride(units) {
      if (!env.test) return false;
      if (units !== null && (!Number.isSafeInteger(units) || units < 0 || units > maxUnits)) return false;
      override = units;
      return true;
    },
    activeMs() {
      return activeTimeMs(state, env.clock);
    },
    activeChallenge() {
      return activeChallenge(state, content);
    },
    computerFor(room, q) {
      return computerAt(content, room, q);
    },
    isComputerDone(room, q) {
      if (room === 0) return state.phase !== "intro";
      const c = computerAt(content, room, q);
      return c !== undefined && isComputerDone(state, content, c);
    },
    isDoorOpen(room) {
      if (room === 0) return state.phase !== "intro";
      const id = roomIdAt(content, room);
      if (id === undefined || state.currentRoom !== id) return false;
      if (isFinalRoom(content, id)) return state.ending === "hero" || state.ending === "survivor";
      return isRoomDone(state, content, id);
    },
    isUnlocked(room, q) {
      const c = computerAt(content, room, q);
      return c !== undefined && isComputerUnlocked(state, content, c);
    },
    roomProgress(room) {
      return scored(room).filter((c) => isComputerDone(state, content, c)).length;
    },
  };
}

const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const run: RunStore = createRunStore({ clock: systemClock, random: Math.random, newId, eventId: currentEventId, test: TEST });
