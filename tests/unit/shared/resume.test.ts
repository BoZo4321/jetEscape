import { describe, expect, it } from "vitest";
import { answerFor } from "./answers";
import { activeTimeMs, createRunState, gameReducer, isNicknameExpired, parseRunState } from "../../../packages/shared/src";
import type { GameAction, RunState } from "../../../packages/shared/src";

const RUN_ID = "resume-run";

const setup = () => {
  let t = 1_000_000;
  const clock = { now: () => t, advance: (ms: number) => void (t += ms) };
  const step = (s: RunState, a: GameAction): RunState => gameReducer(s, a, { clock, random: () => 0.5 });
  const play = (s: RunState, ...actions: GameAction[]) => actions.reduce(step, s);
  const fresh = createRunState({ runId: RUN_ID, eventId: "e", sessionStartedAt: t });
  return { clock, step, play, fresh };
};

/** What the phone stores and reads back: JSON through localStorage, validated on load. */
const roundTrip = (s: RunState): RunState => {
  const parsed = parseRunState(JSON.parse(JSON.stringify(s)));
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.state;
};

const skipAll = (s: RunState, play: (s: RunState, ...a: GameAction[]) => RunState): RunState => {
  const skip = (id: string, stages = 1): GameAction[] => [
    { type: "OPEN_COMPUTER", computerId: id },
    ...Array.from({ length: stages }, (): GameAction[] => [{ type: "SKIP" }, { type: "CLOSE_FEEDBACK" }]).flat(),
  ];
  return play(
    s,
    ...skip("forest-1"), ...skip("forest-2"), ...skip("forest-3"), { type: "EXIT_ROOM" },
    ...skip("pond-1"), ...skip("pond-2"), ...skip("pond-3"), { type: "EXIT_ROOM" },
    ...skip("cave-1"), ...skip("cave-2"), ...skip("cave-3", 2),
  );
};

describe("RESUME after a reload", () => {
  it("an open challenge keeps counting while the game was closed", () => {
    const { clock, step, play, fresh } = setup();
    let s = play(fresh, { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    clock.advance(10_000);
    const savedAt = clock.now();
    const stored = roundTrip(s);
    clock.advance(5 * 60_000); // closed for 5 minutes, looking up the answer
    s = step(stored, { type: "RESUME", pausedAt: savedAt });
    expect(s.phase).toBe("challenge-active");
    expect(activeTimeMs(s, clock)).toBe(10_000 + 5 * 60_000);
    clock.advance(2_000);
    s = step(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: answerFor("forest-quiz", true, RUN_ID) });
    expect(s.accumulatedTimeMs).toBe(10_000 + 5 * 60_000 + 2_000);
    expect(s.challengeTimeMs["forest-quiz"]).toBe(s.accumulatedTimeMs);
  });

  it("time spent walking or closed outside a challenge is not counted", () => {
    const { clock, step, play, fresh } = setup();
    let s = play(fresh, { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    clock.advance(4_000);
    s = play(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: answerFor("forest-quiz", true, RUN_ID) }, { type: "CLOSE_FEEDBACK" });
    const savedAt = clock.now();
    const stored = roundTrip(s);
    clock.advance(60 * 60_000);
    s = step(stored, { type: "RESUME", pausedAt: savedAt });
    expect(s).toBe(stored); // nothing to adjust
    expect(activeTimeMs(s, clock)).toBe(4_000);
  });

  it("a locked answer is never scored again after restoring", () => {
    const { step, play, fresh } = setup();
    let s = play(fresh, { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    s = step(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: answerFor("forest-quiz", false, RUN_ID) });
    const restored = step(roundTrip(s), { type: "RESUME", pausedAt: 0 });
    expect(restored.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 0 });
    const again = step(restored, { type: "SUBMIT", objectiveId: "forest-quiz", answer: answerFor("forest-quiz", true, RUN_ID) });
    expect(again).toBe(restored);
  });

  it("a partly locked challenge stays partly locked (bug-fix: locate done, fix open)", () => {
    const { step, play, fresh } = setup();
    let s = play(fresh, { type: "START" });
    const skip = (id: string): GameAction[] => [{ type: "OPEN_COMPUTER", computerId: id }, { type: "SKIP" }, { type: "CLOSE_FEEDBACK" }];
    s = play(s, ...skip("forest-1"), ...skip("forest-2"), ...skip("forest-3"), { type: "EXIT_ROOM" });
    s = play(s, ...skip("pond-1"), ...skip("pond-2"), ...skip("pond-3"), { type: "EXIT_ROOM" });
    s = play(s, { type: "OPEN_COMPUTER", computerId: "cave-2" });
    s = step(s, { type: "SUBMIT", objectiveId: "cave-bug-fix.locate", answer: answerFor("cave-bug-fix.locate", true, RUN_ID) });
    const restored = step(roundTrip(s), { type: "RESUME", pausedAt: 0 });
    expect(restored.phase).toBe("challenge-active");
    expect(restored.objectiveResults["cave-bug-fix.locate"]).toMatchObject({ status: "locked", scoreUnits: 5000 });
    expect(restored.objectiveResults["cave-bug-fix.fix"]?.status).toBe("pending");
    expect(step(restored, { type: "SUBMIT", objectiveId: "cave-bug-fix.locate", answer: answerFor("cave-bug-fix.locate", true, RUN_ID) })).toBe(restored);
  });

  it("the nickname deadline does not run while the game was closed", () => {
    const { clock, step, play, fresh } = setup();
    let s = step(skipAll(play(fresh, { type: "START" }), play), { type: "REBOOT" });
    expect(s.phase).toBe("ending");
    clock.advance(20_000); // 20 s of the 60 s used
    const savedAt = clock.now();
    const stored = roundTrip(s);
    clock.advance(10 * 60_000);
    expect(isNicknameExpired(stored, clock)).toBe(true); // without RESUME it would be gone
    s = step(stored, { type: "RESUME", pausedAt: savedAt });
    expect(isNicknameExpired(s, clock)).toBe(false);
    clock.advance(39_000);
    expect(isNicknameExpired(s, clock)).toBe(false);
    clock.advance(1_000);
    expect(isNicknameExpired(s, clock)).toBe(true);
  });

  it("a pausedAt in the future (clock moved back) changes nothing", () => {
    const { clock, step, play, fresh } = setup();
    const s = step(skipAll(play(fresh, { type: "START" }), play), { type: "REBOOT" });
    const r = step(s, { type: "RESUME", pausedAt: clock.now() + 99_000 });
    expect(r.endedAt).toBe(s.endedAt);
    expect(step(s, { type: "RESUME", pausedAt: Number.NaN })).toBe(s);
  });
});
