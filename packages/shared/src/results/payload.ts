import { determineEnding } from "../endings";
import { evaluateObjective } from "../evaluators";
import { DEFAULT_CONTENT, DEFAULT_GAME_CONFIG, type GameContent } from "../engine/content";
import { computeObjectiveUnits, maxScoreUnits } from "../scoring";
import type { ChallengeId, Ending, GameConfig, ObjectiveAnswer, ObjectiveId, RunState } from "../types";
import { normalizeNickname } from "./nickname";

export const RESULT_PAYLOAD_VERSION = 1;

export type ObjectiveSubmission =
  | { status: "answered"; answer: ObjectiveAnswer }
  | { status: "skipped" };

/**
 * Final result sent once to POST /api/score (via the outbox).
 * Contains raw answers and timings only — never claimed points or ending;
 * the server recomputes both with recomputeResult().
 */
export interface RunResultPayload {
  payloadVersion: typeof RESULT_PAYLOAD_VERSION;
  runId: string;
  eventId: string;
  challengeVersion: string;
  nickname: string;
  objectives: Record<ObjectiveId, ObjectiveSubmission>;
  challengeTimeMs: Record<ChallengeId, number>;
  timeMs: number;
}

/** Builds the payload from a finished run (phase "results"), otherwise null. */
export function buildResultPayload(state: RunState): RunResultPayload | null {
  if (state.phase !== "results" || state.nickname === null) return null;
  const objectives: Record<ObjectiveId, ObjectiveSubmission> = {};
  for (const [id, result] of Object.entries(state.objectiveResults)) {
    if (result === undefined) continue;
    if (result.status === "skipped") {
      objectives[id] = { status: "skipped" };
    } else {
      const answer = state.answers[id];
      if (result.status !== "locked" || answer === undefined) return null;
      objectives[id] = { status: "answered", answer };
    }
  }
  const challengeTimeMs: Record<ChallengeId, number> = {};
  for (const id of state.assignedChallengeIds) challengeTimeMs[id] = state.challengeTimeMs[id] ?? 0;
  return {
    payloadVersion: RESULT_PAYLOAD_VERSION,
    runId: state.runId,
    eventId: state.eventId,
    challengeVersion: state.challengeVersion,
    nickname: state.nickname,
    objectives,
    challengeTimeMs,
    timeMs: state.accumulatedTimeMs,
  };
}

export type RecomputeResult =
  | {
      ok: true;
      scoreUnits: number;
      timeMs: number;
      ending: Ending;
      objectiveScores: Record<ObjectiveId, number>;
    }
  | { ok: false; errors: string[] };

export interface RecomputeOptions {
  content?: GameContent;
  /** The event's frozen config (ending thresholds). */
  config?: GameConfig;
}

/**
 * Server-side validation and official recomputation of a submitted run.
 * Uses the same evaluators and scoring as the client, so an honest client
 * always gets the same score and ending it showed the player.
 * Expects an already shape-validated payload (see parseResultPayload).
 */
export function recomputeResult(payload: RunResultPayload, options: RecomputeOptions = {}): RecomputeResult {
  const content = options.content ?? DEFAULT_CONTENT;
  const config = options.config ?? DEFAULT_GAME_CONFIG;
  const errors: string[] = [];

  if (payload.payloadVersion !== RESULT_PAYLOAD_VERSION) errors.push("unsupported payload version");
  if (payload.challengeVersion !== content.version) errors.push("challenge version mismatch");
  if (normalizeNickname(payload.nickname) !== payload.nickname) errors.push("invalid nickname");

  // Objectives: exactly the known set, every answer must evaluate.
  const objectiveScores: Record<ObjectiveId, number> = {};
  const known = new Set<string>();
  for (const challenge of content.challenges) {
    for (const objective of challenge.objectives) {
      known.add(objective.id);
      const submission = payload.objectives[objective.id];
      if (submission === undefined) {
        errors.push(`missing objective ${objective.id}`);
      } else if (submission.status === "skipped") {
        objectiveScores[objective.id] = 0;
      } else {
        const correctness = evaluateObjective(challenge, objective.id, submission.answer, { runId: payload.runId });
        if (correctness === null) errors.push(`invalid answer for ${objective.id}`);
        else objectiveScores[objective.id] = computeObjectiveUnits(objective.weight, correctness);
      }
    }
  }
  for (const id of Object.keys(payload.objectives)) {
    if (!known.has(id)) errors.push(`unknown objective ${id}`);
  }

  // Timings: one non-negative integer per challenge, summing to the total.
  const challengeIds = new Set(content.challenges.map((c) => c.id));
  let timeSum = 0;
  for (const id of challengeIds) {
    const ms = payload.challengeTimeMs[id];
    if (ms === undefined || !Number.isSafeInteger(ms) || ms < 0) errors.push(`invalid time for ${id}`);
    else timeSum += ms;
  }
  for (const id of Object.keys(payload.challengeTimeMs)) {
    if (!challengeIds.has(id)) errors.push(`unknown challenge time ${id}`);
  }
  if (!Number.isSafeInteger(payload.timeMs) || payload.timeMs !== timeSum) errors.push("time total mismatch");

  if (errors.length > 0) return { ok: false, errors };

  const scoreUnits = Object.values(objectiveScores).reduce((a, b) => a + b, 0);
  return {
    ok: true,
    scoreUnits,
    timeMs: payload.timeMs,
    ending: determineEnding(scoreUnits, maxScoreUnits(content.challenges), config.endings),
    objectiveScores,
  };
}
