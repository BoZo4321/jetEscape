import { z } from "zod";
import { RESULT_PAYLOAD_VERSION, type RunResultPayload } from "../results/payload";
import { nonNegativeInt, ObjectiveAnswerSchema, type Assert, type Same } from "./common";

/** Generous size guards against oversized payloads. */
const MAX_ID_LENGTH = 128;
const MAX_ENTRIES = 100;

const id = z.string().min(1).max(MAX_ID_LENGTH);

export const RunResultPayloadSchema = z.object({
  payloadVersion: z.literal(RESULT_PAYLOAD_VERSION),
  runId: id,
  eventId: id,
  challengeVersion: id,
  nickname: z.string().max(64),
  objectives: z
    .record(
      id,
      z.discriminatedUnion("status", [
        z.object({ status: z.literal("answered"), answer: ObjectiveAnswerSchema }),
        z.object({ status: z.literal("skipped") }),
      ]),
    )
    .refine((o) => Object.keys(o).length <= MAX_ENTRIES, "too many objectives"),
  challengeTimeMs: z
    .record(id, nonNegativeInt)
    .refine((o) => Object.keys(o).length <= MAX_ENTRIES, "too many challenge times"),
  timeMs: nonNegativeInt,
});

type Parsed = z.infer<typeof RunResultPayloadSchema>;
export type _PayloadChecks = [
  Assert<Same<keyof Parsed, keyof RunResultPayload>>,
  Assert<Parsed extends RunResultPayload ? true : false>,
];

export type ParsePayloadResult = { ok: true; payload: RunResultPayload } | { ok: false; message: string };

/**
 * Shape validation for POST /api/score bodies. Run before recomputeResult(),
 * which then checks content (objectives, answers, timings) and scores.
 */
export function parseResultPayload(raw: unknown): ParsePayloadResult {
  const parsed = RunResultPayloadSchema.safeParse(raw);
  return parsed.success
    ? { ok: true, payload: parsed.data }
    : { ok: false, message: z.prettifyError(parsed.error) };
}
