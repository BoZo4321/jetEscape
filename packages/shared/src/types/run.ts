import type { ObjectiveAnswer } from "./answer";
import type { ChallengeId } from "./challenge";
import type { ObjectiveId, ObjectiveResult } from "./objective";
import type { ComputerId, RoomId } from "./room";
import type { EndingConfig } from "../endings/endings";

export type Ending = "system-failure" | "survivor" | "hero";

// TODO: exact set of statuses not defined in the brief yet.
export type CompletionStatus = "in-progress" | "finished";

/**
 * Engine state machine (brief §9):
 * intro -> room-exploration -> challenge-active -> challenge-feedback
 *       -> room-exploration -> ... -> ending (+ nickname entry) -> results
 */
export type GamePhase =
  | "intro"
  | "room-exploration"
  | "challenge-active"
  | "challenge-feedback"
  | "ending"
  | "results";

/** Configuration frozen into a run when it starts. */
export interface GameConfig {
  endings: EndingConfig;
  /** Time after REBOOT to enter a nickname before an automatic one is used. */
  nicknameTimeoutMs: number;
}

export interface GridPosition {
  x: number;
  y: number;
}

/** Persisted run snapshot (brief §10). */
export interface RunState {
  /** Snapshot shape version (schemas/RUN_STATE_SCHEMA_VERSION); bump on shape change. */
  schemaVersion: 1;
  runId: string;
  eventId: string;
  challengeVersion: string;
  frozenConfig: GameConfig;
  assignedChallengeIds: readonly ChallengeId[];
  phase: GamePhase;
  currentRoom: RoomId;
  playerPosition: GridPosition;
  activeComputerId: ComputerId | null;
  /** Index into Computer.stages of the active computer. */
  activeStage: number | null;
  // TODO: typed drafts per ChallengeType come with the answer/draft unions.
  drafts: Partial<Record<ChallengeId, unknown>>;
  objectiveResults: Partial<Record<ObjectiveId, ObjectiveResult>>;
  /** First (scored) answer per objective; sent to the server for recomputation. */
  answers: Partial<Record<ObjectiveId, ObjectiveAnswer>>;
  /** Epoch ms when the current timed segment started, null when not timing. */
  activeStartedAt: number | null;
  accumulatedTimeMs: number;
  /** Active ms per challenge; sums to accumulatedTimeMs. Sent to the server. */
  challengeTimeMs: Partial<Record<ChallengeId, number>>;
  /** Epoch ms. */
  sessionStartedAt: number;
  completionStatus: CompletionStatus;
  ending: Ending | null;
  /** Epoch ms of REBOOT; starts the nickname deadline. */
  endedAt: number | null;
  /** Set when leaving the ending (entered, skipped or timed out). */
  nickname: string | null;
}
