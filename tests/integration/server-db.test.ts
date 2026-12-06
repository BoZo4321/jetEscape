import { describe, expect, it } from "vitest";
import { openDb } from "../../apps/server/src/database/db";

describe("server database", () => {
  it("creates schema and one active event", () => {
    const db = openDb(":memory:");
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all();
    expect(tables.map((t) => t.name)).toEqual(expect.arrayContaining(["app_settings", "events", "runs"]));
    const active = db.prepare("SELECT active_event_id FROM app_settings WHERE id = 1").get();
    expect(active?.active_event_id).toBeTypeOf("string");
  });

  it("rejects a duplicate run in the same event", () => {
    const db = openDb(":memory:");
    const { active_event_id: eventId } = db.prepare("SELECT active_event_id FROM app_settings").get() as {
      active_event_id: string;
    };
    const insert = db.prepare(
      `INSERT INTO runs (run_id, event_id, nickname, score_units, time_ms, ending, challenge_version, payload_json, received_at)
       VALUES (?, ?, ?, 0, 0, 'failure', 'v', '{}', 'now')`,
    );
    insert.run("r1", eventId, "'; DROP TABLE runs; --");
    expect(() => insert.run("r1", eventId, "x")).toThrow(/UNIQUE/);
    expect(db.prepare("SELECT nickname FROM runs").get()?.nickname).toBe("'; DROP TABLE runs; --");
  });
});
