import { parseResultPayload, recomputeResult, UNITS_PER_POINT } from "@jetescape/shared";
import { transaction, type Db } from "../database/db";
import { getActiveEvent } from "../repositories/events";
import { findRun, insertRun, rankOf, runCounts, topRuns, type RunRow } from "../repositories/runs";

export interface ServiceResult {
  status: number;
  body: unknown;
}

/** Response shape the web client expects (apps/web/src/api/types.ts). */
const toEntry = (r: RunRow) => ({
  nickname: r.nickname,
  score: r.scoreUnits / UNITS_PER_POINT,
  timeMs: r.timeMs,
  ending: r.ending,
  createdAt: r.receivedAt,
});

/**
 * POST /api/score: validate, recompute the official score with shared (never trust the client),
 * store once. Exact retry → same result; different payload for a known runId → 409.
 */
export function submitRun(db: Db, raw: unknown, now: () => Date = () => new Date()): ServiceResult {
  const parsed = parseResultPayload(raw);
  if (!parsed.ok) return { status: 400, body: { error: parsed.message } };
  const p = parsed.payload;
  const payloadJson = JSON.stringify(p);

  return transaction(db, () => {
    const event = getActiveEvent(db);
    if (p.eventId !== event.id) return { status: 422, body: { error: "run belongs to another event" } };

    const known = findRun(db, event.id, p.runId);
    if (known) {
      if (known.payloadJson !== payloadJson) return { status: 409, body: { error: "conflicting payload for this runId" } };
      return { status: 200, body: { runId: p.runId, rank: rankOf(db, event.id, known) } };
    }

    const result = recomputeResult(p);
    if (!result.ok) return { status: 422, body: { error: "invalid run", details: result.errors } };

    const run: RunRow = {
      runId: p.runId,
      nickname: p.nickname,
      scoreUnits: result.scoreUnits,
      timeMs: result.timeMs,
      ending: result.ending,
      payloadJson,
      receivedAt: now().toISOString(),
    };
    insertRun(db, event.id, event.challengeVersion, run);
    return { status: 200, body: { runId: p.runId, rank: rankOf(db, event.id, run) } };
  });
}

export function leaderboard(db: Db, limit: number) {
  return topRuns(db, getActiveEvent(db).id, limit).map(toEntry);
}

export function boothSnapshot(db: Db) {
  const eventId = getActiveEvent(db).id;
  return { leaderboard: topRuns(db, eventId, 10).map(toEntry), ...runCounts(db, eventId) };
}

/** Admin screen: every run of the active event in leaderboard order, plus the booth counters. */
export function allResults(db: Db) {
  const eventId = getActiveEvent(db).id;
  return {
    runs: topRuns(db, eventId, 1000).map((r) => ({ runId: r.runId, ...toEntry(r) })),
    ...runCounts(db, eventId),
  };
}

export function publicConfig(db: Db) {
  const e = getActiveEvent(db);
  return {
    eventId: e.id,
    eventName: e.name,
    difficulty: e.difficulty,
    prizeText: e.prizeText,
    challengeVersion: e.challengeVersion,
  };
}
