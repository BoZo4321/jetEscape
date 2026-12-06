/**
 * Schema migrations (docs/brief.md §11). Applied in order; PRAGMA user_version stores how many ran.
 * Never edit a released migration – append a new one.
 */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE events (
    id                TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    difficulty        TEXT NOT NULL DEFAULT 'normal',
    prize_text        TEXT NOT NULL DEFAULT '',
    challenge_version TEXT NOT NULL,
    settings_json     TEXT NOT NULL DEFAULT '{}',
    created_at        TEXT NOT NULL
  );

  CREATE TABLE app_settings (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    active_event_id TEXT NOT NULL REFERENCES events(id),
    game_enabled    INTEGER NOT NULL DEFAULT 1,
    updated_at      TEXT NOT NULL
  );

  CREATE TABLE runs (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id            TEXT NOT NULL,
    event_id          TEXT NOT NULL REFERENCES events(id),
    nickname          TEXT NOT NULL,
    score_units       INTEGER NOT NULL,
    time_ms           INTEGER NOT NULL,
    ending            TEXT NOT NULL,
    challenge_version TEXT NOT NULL,
    payload_json      TEXT NOT NULL,
    received_at       TEXT NOT NULL,
    UNIQUE (event_id, run_id)
  );

  CREATE INDEX runs_leaderboard ON runs (event_id, score_units DESC, time_ms ASC);
  `,
];
