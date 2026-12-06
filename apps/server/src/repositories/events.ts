import type { Db } from "../database/db";

export interface ActiveEvent {
  id: string;
  name: string;
  difficulty: string;
  prizeText: string;
  challengeVersion: string;
  gameEnabled: boolean;
}

export function getActiveEvent(db: Db): ActiveEvent {
  const row = db
    .prepare(
      `SELECT e.id, e.name, e.difficulty, e.prize_text, e.challenge_version, s.game_enabled
       FROM app_settings s JOIN events e ON e.id = s.active_event_id
       WHERE s.id = 1`,
    )
    .get() as
    | { id: string; name: string; difficulty: string; prize_text: string; challenge_version: string; game_enabled: number }
    | undefined;
  if (!row) throw new Error("no active event");
  return {
    id: row.id,
    name: row.name,
    difficulty: row.difficulty,
    prizeText: row.prize_text,
    challengeVersion: row.challenge_version,
    gameEnabled: row.game_enabled === 1,
  };
}
