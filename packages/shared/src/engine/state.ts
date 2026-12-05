import { pendingObjective } from "../scoring";
import type { GameConfig, ObjectiveResult, RunState } from "../types";
import { DEFAULT_CONTENT, DEFAULT_GAME_CONFIG, type GameContent } from "./content";

export interface NewRunParams {
  runId: string;
  eventId: string;
  /** Epoch ms. */
  sessionStartedAt: number;
}

/** Fresh run in the intro, every objective pending. */
export function createRunState(
  params: NewRunParams,
  content: GameContent = DEFAULT_CONTENT,
  config: GameConfig = DEFAULT_GAME_CONFIG,
): RunState {
  const objectiveResults: Record<string, ObjectiveResult> = {};
  for (const challenge of content.challenges) {
    for (const o of challenge.objectives) objectiveResults[o.id] = pendingObjective(o.id);
  }
  return {
    schemaVersion: 1,
    runId: params.runId,
    eventId: params.eventId,
    challengeVersion: content.version,
    frozenConfig: config,
    assignedChallengeIds: content.challenges.map((c) => c.id),
    phase: "intro",
    currentRoom: content.roomOrder[0] ?? "intro",
    playerPosition: { x: 0, y: 0 },
    activeComputerId: null,
    activeStage: null,
    drafts: {},
    objectiveResults,
    answers: {},
    activeStartedAt: null,
    accumulatedTimeMs: 0,
    challengeTimeMs: {},
    sessionStartedAt: params.sessionStartedAt,
    completionStatus: "in-progress",
    ending: null,
    endedAt: null,
    nickname: null,
  };
}
