import type { ChallengeId } from "./challenge";
import type { ObjectiveId, ObjectiveResult } from "./objective";
import type { ComputerId, RoomId } from "./room";

export type Ending = "system-failure" | "survivor" | "hero";

// TODO: exact set of statuses not defined in the brief yet.
export type CompletionStatus = "in-progress" | "finished";

export interface GridPosition {
  x: number;
  y: number;
}

/** Persisted run snapshot (brief §10). Types only, no logic. */
export interface RunState {
  runId: string;
  eventId: string;
  challengeVersion: string;
  // TODO: shape of frozen event config not defined yet.
  frozenConfig: unknown;
  assignedChallengeIds: readonly ChallengeId[];
  currentRoom: RoomId;
  playerPosition: GridPosition;
  activeComputerId: ComputerId | null;
  /** Index into Computer.stages of the active computer. */
  activeStage: number | null;
  // TODO: typed drafts per ChallengeType come with the answer/draft unions.
  drafts: Partial<Record<ChallengeId, unknown>>;
  objectiveResults: Partial<Record<ObjectiveId, ObjectiveResult>>;
  /** Epoch ms when the current timed segment started, null when not timing. */
  activeStartedAt: number | null;
  accumulatedTimeMs: number;
  /** Epoch ms. */
  sessionStartedAt: number;
  completionStatus: CompletionStatus;
  ending: Ending | null;
}
