import type { Db } from "../database/db";

export interface ActiveEvent {
  id: string;
  name: string;
  difficulty: string;
  prizeText: string;
  challengeVersion: string;
}

export function getActiveEvent(db: Db): ActiveEvent {
  const row = db
    .prepare(
      `SELECT e.id, e.name, e.difficulty, e.prize_text, e.challenge_version
       FROM app_settings s JOIN events e ON e.id = s.active_event_id
       WHERE s.id = 1`,
    )
    .get() as
    | { id: string; name: string; difficulty: string; prize_text: string; challenge_version: string }
    | undefined;
  if (!row) throw new Error("no active event");
  return {
    id: row.id,
    name: row.name,
    difficulty: row.difficulty,
    prizeText: row.prize_text,
    challengeVersion: row.challenge_version,
  };
}

/** Reset = a new event that copies the active one's settings; old runs stay in the database. */
export function createEventFromActive(db: Db, newId: string, challengeVersion: string, now: string): void {
  db.prepare(
    `INSERT INTO events (id, name, difficulty, prize_text, challenge_version, settings_json, created_at)
     SELECT ?, e.name, e.difficulty, e.prize_text, ?, e.settings_json, ?
     FROM app_settings s JOIN events e ON e.id = s.active_event_id WHERE s.id = 1`,
  ).run(newId, challengeVersion, now);
  db.prepare("UPDATE app_settings SET active_event_id = ?, updated_at = ? WHERE id = 1").run(newId, now);
}
