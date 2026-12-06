import { describe, expect, it } from "vitest";
import { answerFor } from "./answers";
import {
  CHALLENGES,
  activeTimeMs,
  createRunState,
  gameReducer,
} from "../../../packages/shared/src";
import type { GameAction, RunState } from "../../../packages/shared/src";

const RUN_ID = "r";
const right = (id: string) => answerFor(id, true, RUN_ID);
const wrong = (id: string) => answerFor(id, false, RUN_ID);

/** Fake clock: time only moves when the test says so. */
const fakeClock = (start = 1_000_000) => {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
};

const setup = () => {
  const clock = fakeClock();
  const step = (s: RunState, a: GameAction): RunState => gameReducer(s, a, { clock, random: () => 0.5 });
  const fresh = createRunState({ runId: "r", eventId: "e", sessionStartedAt: clock.now() });
  return { clock, step, fresh };
};

const objectivesOf = (id: string) => CHALLENGES.find((c) => c.id === id)!.objectives.map((o) => o.id);

describe("ranked timer", () => {
  it("does not count intro, walking or START", () => {
    const { clock, step, fresh } = setup();
    clock.advance(60_000); // intro
    let s = step(fresh, { type: "START" });
    clock.advance(30_000); // walking in the forest
    expect(s.accumulatedTimeMs).toBe(0);
    expect(s.activeStartedAt).toBeNull();
    expect(activeTimeMs(s, clock)).toBe(0);
    s = step(s, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    expect(s.activeStartedAt).toBe(clock.now());
  });

  it("starts on OPEN_COMPUTER and stops on SUBMIT", () => {
    const { clock, step, fresh } = setup();
    let s = step(step(fresh, { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-1" });
    clock.advance(7_000);
    expect(activeTimeMs(s, clock)).toBe(7_000);
    s = step(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") });
    expect(s).toMatchObject({ accumulatedTimeMs: 7_000, activeStartedAt: null });
  });

  it("starts on OPEN_COMPUTER and stops on SKIP", () => {
    const { clock, step, fresh } = setup();
    let s = step(step(fresh, { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-2" });
    clock.advance(4_500);
    s = step(s, { type: "SKIP" });
    expect(s).toMatchObject({ accumulatedTimeMs: 4_500, activeStartedAt: null });
  });

  it("feedback and walking between computers are not counted; segments add up", () => {
    const { clock, step, fresh } = setup();
    let s = step(step(fresh, { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-1" });
    clock.advance(5_000);
    s = step(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") });
    clock.advance(20_000); // reading feedback
    s = step(s, { type: "CLOSE_FEEDBACK" });
    clock.advance(15_000); // walking
    s = step(s, { type: "OPEN_COMPUTER", computerId: "forest-2" });
    clock.advance(9_000);
    s = step(s, { type: "SKIP" });
    expect(s.accumulatedTimeMs).toBe(14_000);
  });

  it("keeps running between objectives of a multi-objective challenge", () => {
    const { clock, step, fresh } = setup();
    let s = step(fresh, { type: "START" });
    for (const id of ["forest-1", "forest-2", "forest-3"]) {
      s = step(step(step(s, { type: "OPEN_COMPUTER", computerId: id }), { type: "SKIP" }), { type: "CLOSE_FEEDBACK" });
    }
    s = step(step(s, { type: "EXIT_ROOM" }), { type: "OPEN_COMPUTER", computerId: "pond-2" });
    clock.advance(3_000);
    s = step(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: right("pond-regex.classification") });
    expect(s.activeStartedAt).not.toBeNull();
    clock.advance(2_000);
    s = step(s, { type: "SUBMIT", objectiveId: "pond-regex.pattern", answer: right("pond-regex.pattern") });
    expect(s).toMatchObject({ accumulatedTimeMs: 5_000, activeStartedAt: null });
  });

  it("final computer: time covers Git and Kotlin, not the feedback between them nor the ending", () => {
    const { clock, step, fresh } = setup();
    let s = step(fresh, { type: "START" });
    const skipComputer = (state: RunState, id: string) =>
      step(step(step(state, { type: "OPEN_COMPUTER", computerId: id }), { type: "SKIP" }), { type: "CLOSE_FEEDBACK" });
    for (const id of ["forest-1", "forest-2", "forest-3"]) s = skipComputer(s, id);
    s = step(s, { type: "EXIT_ROOM" });
    for (const id of ["pond-1", "pond-2", "pond-3"]) s = skipComputer(s, id);
    s = step(s, { type: "EXIT_ROOM" });
    for (const id of ["cave-1", "cave-2"]) s = skipComputer(s, id);
    expect(s.accumulatedTimeMs).toBe(0); // skips with no time passing

    s = step(s, { type: "OPEN_COMPUTER", computerId: "cave-3" });
    clock.advance(30_000); // Git
    for (const id of objectivesOf("cave-git-rescue")) {
      s = step(s, { type: "SUBMIT", objectiveId: id, answer: right(id) });
    }
    expect(s).toMatchObject({ phase: "challenge-feedback", accumulatedTimeMs: 30_000, activeStartedAt: null });
    clock.advance(10_000); // Git feedback, not counted
    s = step(s, { type: "CLOSE_FEEDBACK" });
    expect(s).toMatchObject({ phase: "challenge-active", activeStage: 1, activeStartedAt: clock.now() });
    clock.advance(12_000); // Kotlin
    s = step(s, { type: "SUBMIT", objectiveId: "cave-kotlin-quiz", answer: right("cave-kotlin-quiz") });
    expect(s.accumulatedTimeMs).toBe(42_000);

    clock.advance(5_000);
    s = step(step(s, { type: "CLOSE_FEEDBACK" }), { type: "REBOOT" });
    clock.advance(60_000); // ending
    expect(s.phase).toBe("ending");
    expect(s.accumulatedTimeMs).toBe(42_000);
    expect(activeTimeMs(s, clock)).toBe(42_000);
  });

  it("ignored actions do not touch the timer", () => {
    const { clock, step, fresh } = setup();
    let s = step(step(fresh, { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-1" });
    const startedAt = s.activeStartedAt;
    clock.advance(3_000);
    expect(step(s, { type: "OPEN_COMPUTER", computerId: "forest-2" })).toBe(s);
    expect(step(s, { type: "SUBMIT", objectiveId: "forest-binary", answer: right("forest-binary") })).toBe(s);
    expect(s.activeStartedAt).toBe(startedAt);
  });

  it("survives a reload: timer is not reset by serializing and restoring the run", () => {
    const { clock, step, fresh } = setup();
    let s = step(step(fresh, { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-1" });
    clock.advance(4_000);
    s = JSON.parse(JSON.stringify(s)) as RunState; // page closed and reopened
    clock.advance(6_000);
    s = step(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") });
    expect(s.accumulatedTimeMs).toBe(10_000);
  });

  it("clock going backwards counts as zero, never negative", () => {
    const { clock, step, fresh } = setup();
    let s = step(step(fresh, { type: "START" }), { type: "OPEN_COMPUTER", computerId: "forest-1" });
    clock.advance(-5_000);
    expect(activeTimeMs(s, clock)).toBe(0);
    s = step(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") });
    expect(s.accumulatedTimeMs).toBe(0);
  });
});
