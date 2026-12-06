import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { CHALLENGE_VERSION } from "@jetescape/shared";
import { MIGRATIONS } from "./migrations";

export type Db = DatabaseSync;

/**
 * Opens the SQLite database (file path from DB_PATH, or ":memory:" in tests),
 * enables WAL + foreign keys, runs pending migrations and makes sure an active event exists.
 */
export function openDb(path: string): Db {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  if (path !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  ensureActiveEvent(db);
  return db;
}

/** Runs `fn` inside one short transaction; rolls back if it throws. */
export function transaction<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function migrate(db: Db): void {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = row.user_version; v < MIGRATIONS.length; v++) {
    transaction(db, () => {
      db.exec(MIGRATIONS[v]!);
      db.exec(`PRAGMA user_version = ${v + 1}`); // integer from our own loop, not user input
    });
  }
}

function ensureActiveEvent(db: Db): void {
  if (db.prepare("SELECT 1 FROM app_settings WHERE id = 1").get()) return;
  const now = new Date().toISOString();
  const eventId = randomUUID();
  transaction(db, () => {
    db.prepare("INSERT INTO events (id, name, challenge_version, created_at) VALUES (?, ?, ?, ?)").run(
      eventId,
      "ESCAPE.EXE booth",
      CHALLENGE_VERSION,
      now,
    );
    db.prepare("INSERT INTO app_settings (id, active_event_id, game_enabled, updated_at) VALUES (1, ?, 1, ?)").run(
      eventId,
      now,
    );
  });
}
