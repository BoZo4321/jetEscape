import { z } from "zod";
import { DEFAULT_CONTENT, type GameContent } from "../engine/content";
import type { Ending, GamePhase, ObjectiveAnswer, ObjectiveStatus, RoomId, RunState } from "../types";
import {
  epochMs,
  nonNegativeInt,
  ObjectiveAnswerSchema,
  RoomIdSchema,
  type Assert,
  type Same,
} from "./common";

export const RUN_STATE_SCHEMA_VERSION = 1;

const GamePhaseSchema = z.enum([
  "intro",
  "room-exploration",
  "challenge-active",
  "challenge-feedback",
  "ending",
  "results",
]);
const EndingSchema = z.enum(["system-failure", "survivor", "hero"]);
const ObjectiveStatusSchema = z.enum(["pending", "locked", "skipped"]);

export const RunStateSchema = z.object({
  schemaVersion: z.literal(RUN_STATE_SCHEMA_VERSION),
  runId: z.string().min(1),
  eventId: z.string().min(1),
  challengeVersion: z.string().min(1),
  frozenConfig: z.object({
    endings: z.object({
      survivorThresholdPercent: nonNegativeInt,
      heroThresholdPercent: nonNegativeInt,
    }),
    nicknameTimeoutMs: nonNegativeInt,
  }),
  assignedChallengeIds: z.array(z.string()),
  phase: GamePhaseSchema,
  currentRoom: RoomIdSchema,
  playerPosition: z.object({ x: z.number(), y: z.number() }),
  activeComputerId: z.string().nullable(),
  activeStage: nonNegativeInt.nullable(),
  drafts: z.record(z.string(), z.unknown()),
  objectiveResults: z.record(
    z.string(),
    z.object({ objectiveId: z.string(), status: ObjectiveStatusSchema, scoreUnits: nonNegativeInt }),
  ),
  answers: z.record(z.string(), ObjectiveAnswerSchema),
  activeStartedAt: epochMs.nullable(),
  accumulatedTimeMs: nonNegativeInt,
  challengeTimeMs: z.record(z.string(), nonNegativeInt),
  sessionStartedAt: epochMs,
  completionStatus: z.enum(["in-progress", "finished"]),
  ending: EndingSchema.nullable(),
  endedAt: epochMs.nullable(),
  nickname: z.string().nullable(),
});

// Keep schema and types in sync: enums exactly equal, every RunState field covered,
// and a parsed value is always a valid RunState.
type Parsed = z.infer<typeof RunStateSchema>;
export type _RunStateChecks = [
  Assert<Same<z.infer<typeof GamePhaseSchema>, GamePhase>>,
  Assert<Same<z.infer<typeof EndingSchema>, Ending>>,
  Assert<Same<z.infer<typeof ObjectiveStatusSchema>, ObjectiveStatus>>,
  Assert<Same<z.infer<typeof RoomIdSchema>, RoomId>>,
  Assert<Same<z.infer<typeof ObjectiveAnswerSchema>, ObjectiveAnswer>>,
  Assert<Same<keyof Parsed, keyof RunState>>,
  Assert<Parsed extends RunState ? true : false>,
];

export type ParseRunStateResult =
  | { ok: true; state: RunState }
  | { ok: false; reason: "invalid" | "outdated-schema" | "content-version-mismatch"; message: string };

/**
 * Validates a snapshot restored from storage (already JSON.parse-d).
 * Never throws: corrupt, outdated or foreign snapshots return ok: false,
 * and the caller should start a fresh run (or keep only the outbox).
 */
export function parseRunState(raw: unknown, content: GameContent = DEFAULT_CONTENT): ParseRunStateResult {
  if (typeof raw === "object" && raw !== null && "schemaVersion" in raw && raw.schemaVersion !== RUN_STATE_SCHEMA_VERSION) {
    return { ok: false, reason: "outdated-schema", message: `schemaVersion ${String(raw.schemaVersion)}` };
  }
  const parsed = RunStateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid", message: z.prettifyError(parsed.error) };
  if (parsed.data.challengeVersion !== content.version) {
    return { ok: false, reason: "content-version-mismatch", message: parsed.data.challengeVersion };
  }
  return { ok: true, state: parsed.data };
}
