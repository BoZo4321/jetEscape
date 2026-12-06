import type { Ending } from "@jetescape/shared";
import type { Db } from "../database/db";

/** All SQL for runs lives here; every value goes through a `?` parameter. */

export interface RunRow {
  runId: string;
  nickname: string;
  scoreUnits: number;
  timeMs: number;
  ending: Ending;
  payloadJson: string;
  receivedAt: string;
}

interface DbRunRow {
  run_id: string;
  nickname: string;
  score_units: number;
  time_ms: number;
  ending: string;
  payload_json: string;
  received_at: string;
}

const toRun = (r: DbRunRow): RunRow => ({
  runId: r.run_id,
  nickname: r.nickname,
  scoreUnits: r.score_units,
  timeMs: r.time_ms,
  ending: r.ending as Ending,
  payloadJson: r.payload_json,
  receivedAt: r.received_at,
});

const COLUMNS = "run_id, nickname, score_units, time_ms, ending, payload_json, received_at";
// Same order as compareRuns in shared: score desc, time asc, earlier submission, run id.
const RANK_ORDER = "score_units DESC, time_ms ASC, received_at ASC, run_id ASC";

export function findRun(db: Db, eventId: string, runId: string): RunRow | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM runs WHERE event_id = ? AND run_id = ?`).get(eventId, runId);
  return row ? toRun(row as unknown as DbRunRow) : null;
}

/** True when the event already has this nickname (case-insensitive). */
export function nicknameTaken(db: Db, eventId: string, nickname: string): boolean {
  return db.prepare("SELECT 1 FROM runs WHERE event_id = ? AND nickname = ? COLLATE NOCASE").get(eventId, nickname) !== undefined;
}

export function insertRun(db: Db, eventId: string, challengeVersion: string, run: RunRow): void {
  db.prepare(
    `INSERT INTO runs (run_id, event_id, nickname, score_units, time_ms, ending, challenge_version, payload_json, received_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    run.runId,
    eventId,
    run.nickname,
    run.scoreUnits,
    run.timeMs,
    run.ending,
    challengeVersion,
    run.payloadJson,
    run.receivedAt,
  );
}

/** 1-based position of a stored run in its event's leaderboard. */
export function rankOf(db: Db, eventId: string, run: RunRow): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS ahead FROM runs
       WHERE event_id = ? AND (
         score_units > ?
         OR (score_units = ? AND time_ms < ?)
         OR (score_units = ? AND time_ms = ? AND received_at < ?)
         OR (score_units = ? AND time_ms = ? AND received_at = ? AND run_id < ?)
       )`,
    )
    .get(
      eventId,
      run.scoreUnits,
      run.scoreUnits,
      run.timeMs,
      run.scoreUnits,
      run.timeMs,
      run.receivedAt,
      run.scoreUnits,
      run.timeMs,
      run.receivedAt,
      run.runId,
    ) as { ahead: number };
  return row.ahead + 1;
}

export function topRuns(db: Db, eventId: string, limit: number): RunRow[] {
  return db
    .prepare(`SELECT ${COLUMNS} FROM runs WHERE event_id = ? ORDER BY ${RANK_ORDER} LIMIT ?`)
    .all(eventId, limit)
    .map((r) => toRun(r as unknown as DbRunRow));
}

export function runCounts(db: Db, eventId: string): { completedRuns: number; rescues: number } {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS completed, COALESCE(SUM(ending = 'hero'), 0) AS rescues FROM runs WHERE event_id = ?`,
    )
    .get(eventId) as { completed: number; rescues: number };
  return { completedRuns: row.completed, rescues: row.rescues };
}

