import {
  DEFAULT_CONTENT,
  activeChallenge,
  activeTimeMs,
  createRunState,
  gameReducer,
  isComputerDone,
  isComputerUnlocked,
  isFinalRoom,
  isRoomDone,
  systemClock,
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
  eventId: string;
  content?: GameContent;
}

export interface RunStore {
  readonly state: RunState;
  readonly content: GameContent;
  dispatch(action: GameAction): boolean;
  reset(): void;
  startAt(room: number): void;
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
    createRunState({ runId: env.newId(), eventId: env.eventId, sessionStartedAt: env.clock.now() }, content);
  let state = fresh();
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
      const next = gameReducer(state, action, { clock: env.clock, random: env.random, content });
      if (next === state) return false;
      state = next;
      return true;
    },
    reset() {
      state = fresh();
    },
    startAt(room) {
      state = fresh();
      const id = roomIdAt(content, room);
      if (room > 0 && id !== undefined) state = { ...state, phase: "room-exploration", currentRoom: id };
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

export const run: RunStore = createRunStore({ clock: systemClock, random: Math.random, newId, eventId: "local" });
