import { describe, expect, it } from "vitest";
import {
  createRunState,
  gameReducer,
  parseResultPayload,
  parseRunState,
  recomputeResult,
  buildResultPayload,
  DEFAULT_CONTENT,
} from "../../../packages/shared/src";
import type { GameAction, RunState } from "../../../packages/shared/src";

const env = { clock: { now: () => 1_000 }, random: () => 0 };
const step = (s: RunState, a: GameAction) => gameReducer(s, a, env);
const fresh = () => createRunState({ runId: "r", eventId: "e", sessionStartedAt: 0 });
const roundTrip = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

const finishedRun = (): RunState => {
  let s = step(fresh(), { type: "START" });
  const rooms = [["forest-1", "forest-2", "forest-3"], ["pond-1", "pond-2", "pond-3"], ["cave-1", "cave-2"]];
  rooms.forEach((ids, i) => {
    for (const id of ids) {
      s = [{ type: "OPEN_COMPUTER", computerId: id }, { type: "SKIP" }, { type: "CLOSE_FEEDBACK" }].reduce(
        (acc, a) => step(acc, a as GameAction),
        s,
      );
    }
    if (i < 2) s = step(s, { type: "EXIT_ROOM" });
  });
  for (const a of [
    { type: "OPEN_COMPUTER", computerId: "cave-3" },
    { type: "SUBMIT", objectiveId: "cave-git-rescue.branch", answer: { kind: "placeholder", correct: true } },
    { type: "SKIP" },
    { type: "CLOSE_FEEDBACK" },
    { type: "SKIP" },
    { type: "CLOSE_FEEDBACK" },
    { type: "REBOOT" },
    { type: "SKIP_NICKNAME" },
  ] as GameAction[]) {
    s = step(s, a);
  }
  return s;
};

describe("parseRunState (snapshot restore)", () => {
  it("accepts a fresh and a finished run after a JSON round trip", () => {
    for (const s of [fresh(), finishedRun()]) {
      expect(parseRunState(roundTrip(s))).toEqual({ ok: true, state: s });
    }
  });

  it("accepts a run in the middle of a challenge", () => {
    const s = step(step(fresh(), { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-1" });
    expect(parseRunState(roundTrip(s)).ok).toBe(true);
  });

  it.each([null, "garbage", 42, {}, []])("rejects corrupt data %j", (raw) => {
    expect(parseRunState(raw)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("rejects a snapshot with a broken field", () => {
    const raw = { ...fresh(), phase: "flying" };
    const r = parseRunState(raw);
    expect(r).toMatchObject({ ok: false, reason: "invalid" });
    expect(r.ok ? "" : r.message).toContain("phase");
  });

  it("rejects negative or fractional time", () => {
    expect(parseRunState({ ...fresh(), accumulatedTimeMs: -1 }).ok).toBe(false);
    expect(parseRunState({ ...fresh(), accumulatedTimeMs: 1.5 }).ok).toBe(false);
  });

  it("rejects an outdated schema version", () => {
    expect(parseRunState({ ...fresh(), schemaVersion: 0 })).toMatchObject({ ok: false, reason: "outdated-schema" });
  });

  it("rejects a snapshot from other challenge content", () => {
    expect(parseRunState({ ...fresh(), challengeVersion: "old" })).toMatchObject({
      ok: false,
      reason: "content-version-mismatch",
    });
    expect(parseRunState(fresh(), { ...DEFAULT_CONTENT, version: "next" }).ok).toBe(false);
  });

  it("drops unknown extra fields", () => {
    const r = parseRunState({ ...fresh(), injected: true });
    expect(r.ok && "injected" in r.state).toBe(false);
  });
});

describe("parseResultPayload (POST /api/score)", () => {
  it("accepts a real payload, which then recomputes", () => {
    const payload = buildResultPayload(finishedRun())!;
    const parsed = parseResultPayload(roundTrip(payload));
    expect(parsed).toEqual({ ok: true, payload });
    expect(parsed.ok && recomputeResult(parsed.payload)).toMatchObject({ ok: true, scoreUnits: 5_000 });
  });

  it("strips claimed score / ending fields", () => {
    const parsed = parseResultPayload({ ...buildResultPayload(finishedRun())!, score: 100, ending: "hero" });
    expect(parsed.ok && "score" in parsed.payload).toBe(false);
  });

  it.each([
    ["not an object", "x"],
    ["wrong version", { ...buildResultPayload(finishedRun())!, payloadVersion: 2 }],
    ["missing runId", { ...buildResultPayload(finishedRun())!, runId: undefined }],
    ["negative time", { ...buildResultPayload(finishedRun())!, timeMs: -1 }],
    ["huge nickname", { ...buildResultPayload(finishedRun())!, nickname: "x".repeat(1000) }],
    [
      "bad answer kind",
      {
        ...buildResultPayload(finishedRun())!,
        objectives: { "forest-quiz": { status: "answered", answer: { kind: "regex", pattern: ".*" } } },
      },
    ],
  ])("rejects %s", (_name, raw) => {
    expect(parseResultPayload(raw).ok).toBe(false);
  });

  it("rejects too many objectives", () => {
    const objectives = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`o${i}`, { status: "skipped" }]));
    expect(parseResultPayload({ ...buildResultPayload(finishedRun())!, objectives }).ok).toBe(false);
  });
});
