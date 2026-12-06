import { describe, expect, it } from "vitest";
import { answerFor } from "./answers";
import {
  CHALLENGES,
  buildResultPayload,
  createRunState,
  gameReducer,
  recomputeResult,
  totalScoreUnits,
} from "../../../packages/shared/src";
import type { GameAction, ObjectiveAnswer, RunResultPayload, RunState } from "../../../packages/shared/src";

const RUN_ID = "run-1";
const right = (id: string) => answerFor(id, true, RUN_ID);
const wrong = (id: string) => answerFor(id, false, RUN_ID);

const objectivesOf = (id: string) => CHALLENGES.find((c) => c.id === id)!.objectives.map((o) => o.id);

/** Plays a whole run: each challenge answered right, wrong or skipped, 1 s per challenge. */
const playRun = (plan: Record<string, "right" | "wrong" | "skip">): RunState => {
  let t = 0;
  const clock = { now: () => t };
  const step = (s: RunState, a: GameAction) => gameReducer(s, a, { clock, random: () => 0 });
  let s = step(createRunState({ runId: "run-1", eventId: "ev-1", sessionStartedAt: 0 }), { type: "START" });
  const computers: [string, string[]][] = [
    ["forest-1", ["forest-quiz"]],
    ["forest-2", ["forest-binary"]],
    ["forest-3", ["forest-call-stack"]],
    ["pond-1", ["pond-quiz"]],
    ["pond-2", ["pond-regex"]],
    ["pond-3", ["pond-merge"]],
    ["cave-1", ["cave-quiz"]],
    ["cave-2", ["cave-bug-fix"]],
    ["cave-3", ["cave-git-rescue", "cave-kotlin-quiz"]],
  ];
  computers.forEach(([computerId, stages], i) => {
    s = step(s, { type: "OPEN_COMPUTER", computerId });
    for (const stage of stages) {
      t += 1_000;
      const mode = plan[stage] ?? "right";
      if (mode === "skip") s = step(s, { type: "SKIP" });
      else for (const id of objectivesOf(stage)) {
        s = step(s, { type: "SUBMIT", objectiveId: id, answer: answerFor(id, mode === "right", RUN_ID) });
      }
      t += 5_000; // feedback, not timed
      s = step(s, { type: "CLOSE_FEEDBACK" });
    }
    if (i === 2 || i === 5) s = step(s, { type: "EXIT_ROOM" });
  });
  s = step(s, { type: "REBOOT" });
  return step(s, { type: "SET_NICKNAME", nickname: "Kodee" });
};

describe("result payload", () => {
  it("is only available once the run reached results", () => {
    expect(buildResultPayload(createRunState({ runId: "r", eventId: "e", sessionStartedAt: 0 }))).toBeNull();
  });

  it("contains raw answers, skips and timings, but no score or ending", () => {
    const payload = buildResultPayload(playRun({ "forest-binary": "skip", "pond-merge": "wrong" }))!;
    expect(payload).toMatchObject({ payloadVersion: 1, runId: "run-1", eventId: "ev-1", nickname: "Kodee", timeMs: 10_000 });
    expect(payload.objectives["forest-binary"]).toEqual({ status: "skipped" });
    expect(payload.objectives["pond-merge"]).toEqual({ status: "answered", answer: wrong("pond-merge") });
    expect(Object.keys(payload.challengeTimeMs)).toHaveLength(10);
    expect(payload.challengeTimeMs["cave-git-rescue"]).toBe(1_000);
    expect(payload).not.toHaveProperty("score");
    expect(payload).not.toHaveProperty("ending");
  });
});

describe("server recomputation", () => {
  it.each([
    ["perfect", {}],
    ["mixed", { "forest-binary": "skip", "pond-merge": "wrong", "cave-kotlin-quiz": "wrong" }],
    ["skip cave", { "cave-quiz": "skip", "cave-bug-fix": "skip", "cave-git-rescue": "skip", "cave-kotlin-quiz": "skip" }],
  ] as const)("matches what the client showed (%s)", (_name, plan) => {
    const state = playRun(plan);
    const result = recomputeResult(buildResultPayload(state)!);
    expect(result).toMatchObject({
      ok: true,
      scoreUnits: totalScoreUnits(Object.values(state.objectiveResults)),
      timeMs: state.accumulatedTimeMs,
      ending: state.ending,
    });
  });

  it("uses the event's ending thresholds", () => {
    const payload = buildResultPayload(playRun({ "cave-git-rescue": "skip", "cave-kotlin-quiz": "skip" }))!; // 75
    const config = { endings: { survivorThresholdPercent: 50, heroThresholdPercent: 70 }, nicknameTimeoutMs: 60_000 };
    expect(recomputeResult(payload, { config })).toMatchObject({ ok: true, ending: "hero" });
  });

  const tamper = (fn: (p: RunResultPayload) => void): RunResultPayload => {
    const p = structuredClone(buildResultPayload(playRun({}))!);
    fn(p);
    return p;
  };
  const errorsOf = (p: RunResultPayload) => {
    const r = recomputeResult(p);
    return r.ok ? [] : r.errors;
  };

  it("ignores claimed points: extra fields change nothing", () => {
    const p = tamper((p) => Object.assign(p, { score: 100, ending: "hero" }));
    expect(recomputeResult(p)).toMatchObject({ ok: true, scoreUnits: 100_000 });
  });

  type Tamper = [name: string, mutate: (p: RunResultPayload) => void, error: string];
  const BAD_ANSWER = { kind: "x" } as unknown as ObjectiveAnswer;
  const cases: Tamper[] = [
    ["challenge version", (p) => { p.challengeVersion = "old"; }, "challenge version mismatch"],
    ["nickname", (p) => { p.nickname = " x".repeat(20); }, "invalid nickname"],
    ["missing objective", (p) => { delete p.objectives["cave-quiz"]; }, "missing objective cave-quiz"],
    ["unknown objective", (p) => { p.objectives["bonus"] = { status: "skipped" }; }, "unknown objective bonus"],
    ["bad answer", (p) => { p.objectives["cave-quiz"] = { status: "answered", answer: BAD_ANSWER }; }, "invalid answer for cave-quiz"],
    ["negative time", (p) => { p.challengeTimeMs["pond-quiz"] = -5; }, "invalid time for pond-quiz"],
    ["time sum", (p) => { p.timeMs = 1; }, "time total mismatch"],
    ["unknown time", (p) => { p.challengeTimeMs["bonus"] = 0; }, "unknown challenge time bonus"],
    ["claimed correctness", (p) => { p.objectives["cave-quiz"] = { status: "answered", answer: { kind: "placeholder", correct: true } as unknown as ObjectiveAnswer }; }, "invalid answer for cave-quiz"],
    ["answer of another kind", (p) => { p.objectives["pond-merge"] = { status: "answered", answer: { kind: "choice", choice: 0 } }; }, "invalid answer for pond-merge"],
    ["duplicate frames", (p) => { p.objectives["forest-call-stack"] = { status: "answered", answer: { kind: "frames", frames: ["main", "main", "check", "validate"] } }; }, "invalid answer for forest-call-stack"],
    ["unknown frame", (p) => { p.objectives["forest-call-stack"] = { status: "answered", answer: { kind: "frames", frames: ["main", "load", "check", "hack"] } }; }, "invalid answer for forest-call-stack"],
    ["too few verdicts", (p) => { p.objectives["pond-regex.classification"] = { status: "answered", answer: { kind: "verdicts", allow: [true] } }; }, "invalid answer for pond-regex.classification"],
    ["choice out of range", (p) => { p.objectives["cave-kotlin-quiz"] = { status: "answered", answer: { kind: "choice", choice: 7 } }; }, "invalid answer for cave-kotlin-quiz"],
    ["unknown git command", (p) => { p.objectives["cave-git-rescue.commit"] = { status: "answered", answer: { kind: "commands", commands: [1, 2, 99] } }; }, "invalid answer for cave-git-rescue.commit"],
  ];

  it("a perfect run is worth exactly 100 points", () => {
    expect(recomputeResult(buildResultPayload(playRun({}))!)).toMatchObject({ ok: true, scoreUnits: 100_000, ending: "hero" });
  });

  it("the Binary Lock answer only fits its own run: another run ID makes it wrong", () => {
    const p = tamper((p) => { p.runId = "someone-else"; });
    expect(recomputeResult(p)).toMatchObject({ ok: true, scoreUnits: 88_000, objectiveScores: { "forest-binary": 0 } });
  });

  it.each(cases)("rejects tampered %s", (_name, mutate, error) => {
    expect(errorsOf(tamper(mutate))).toContain(error);
  });
});
