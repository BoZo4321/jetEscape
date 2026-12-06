import type { Ending, RunResultPayload } from "@jetescape/shared";

/*
 * API contract between web and server.
 * Request bodies come from shared (RunResultPayload). Response shapes are
 * PROPOSED – confirm with back before the server is built.
 */

export type { RunResultPayload };

/** POST /api/score → the server recomputes score and ending; an exact retry returns the same result. */
export interface ScoreResponse {
  runId: string;
  rank: number;
}

/** One row of GET /api/leaderboard. score is in points (one decimal), createdAt ISO 8601. */
export interface LeaderboardEntry {
  nickname: string;
  score: number;
  timeMs: number;
  ending: Ending;
  createdAt: string;
}

/** GET /api/booth */
export interface BoothSnapshot {
  leaderboard: LeaderboardEntry[];
  completedRuns: number;
  rescues: number;
}

/** GET /api/config: the active event. Runs carry eventId; the server rejects runs of other events. */
export interface EventConfig {
  eventId: string;
  eventName: string;
}
