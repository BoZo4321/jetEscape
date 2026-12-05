import { describe, expect, it } from "vitest";
import {
  autoNickname,
  createRunState,
  gameReducer,
  isNicknameExpired,
  nicknameDeadline,
  normalizeNickname,
} from "../../../packages/shared/src";
import type { GameAction, RunState } from "../../../packages/shared/src";

describe("nickname rules", () => {
  it.each([
    ["  Kodee  ", "Kodee"],
    ["a", "a"],
    ["1234567890123456", "1234567890123456"],
    ["Đorđe Čučković", "Đorđe Čučković"],
    ["🚀🚀🚀", "🚀🚀🚀"],
  ])("accepts %j", (raw, expected) => {
    expect(normalizeNickname(raw)).toBe(expected);
  });

  it.each(["", "   ", "12345678901234567", "bad\nname", "tab\tname"])("rejects %j", (raw) => {
    expect(normalizeNickname(raw)).toBeNull();
  });
});

describe("auto nickname", () => {
  it("uses the full 1000–99999 range", () => {
    expect(autoNickname(() => 0)).toBe("Player 1000");
    expect(autoNickname(() => 0.999999999)).toBe("Player 99999");
    expect(autoNickname(() => 0.5)).toBe("Player 50500");
  });

  it("stays in range even with an out-of-range random source", () => {
    expect(autoNickname(() => 1)).toBe("Player 99999");
    expect(autoNickname(() => -0.1)).toBe("Player 1000");
  });

  it("always passes the nickname rules", () => {
    expect(normalizeNickname(autoNickname(() => 0.999999999))).not.toBeNull();
  });
});

describe("nickname in the engine", () => {
  const SKIP_ALL: GameAction[] = [{ type: "START" }];
  const rooms = [["forest-1", "forest-2", "forest-3"], ["pond-1", "pond-2", "pond-3"], ["cave-1", "cave-2"]];
  rooms.forEach((ids, i) => {
    for (const id of ids) {
      SKIP_ALL.push({ type: "OPEN_COMPUTER", computerId: id }, { type: "SKIP" }, { type: "CLOSE_FEEDBACK" });
    }
    if (i < 2) SKIP_ALL.push({ type: "EXIT_ROOM" });
  });
  SKIP_ALL.push(
    { type: "OPEN_COMPUTER", computerId: "cave-3" },
    { type: "SKIP" },
    { type: "CLOSE_FEEDBACK" },
    { type: "SKIP" },
    { type: "CLOSE_FEEDBACK" },
    { type: "REBOOT" },
  );

  const setup = () => {
    let t = 1_000_000;
    const clock = { now: () => t };
    const advance = (ms: number) => {
      t += ms;
    };
    const step = (s: RunState, a: GameAction) => gameReducer(s, a, { clock, random: () => 0 });
    const atEnding = SKIP_ALL.reduce(step, createRunState({ runId: "r", eventId: "e", sessionStartedAt: t }));
    return { clock, advance, step, atEnding };
  };

  it("REBOOT records endedAt and opens a 60 s nickname window", () => {
    const { clock, atEnding } = setup();
    expect(atEnding).toMatchObject({ phase: "ending", endedAt: clock.now(), nickname: null });
    expect(nicknameDeadline(atEnding)).toBe(clock.now() + 60_000);
  });

  it("SET_NICKNAME stores the trimmed name and moves to results", () => {
    const { step, atEnding } = setup();
    expect(step(atEnding, { type: "SET_NICKNAME", nickname: "  Kodee " })).toMatchObject({
      phase: "results",
      nickname: "Kodee",
    });
  });

  it("invalid nickname is ignored", () => {
    const { step, atEnding } = setup();
    expect(step(atEnding, { type: "SET_NICKNAME", nickname: "   " })).toBe(atEnding);
    expect(step(atEnding, { type: "SET_NICKNAME", nickname: "x".repeat(17) })).toBe(atEnding);
  });

  it("SKIP_NICKNAME assigns an automatic name", () => {
    const { step, atEnding } = setup();
    expect(step(atEnding, { type: "SKIP_NICKNAME" })).toMatchObject({ phase: "results", nickname: "Player 1000" });
  });

  it("after 60 s the name can no longer be entered, only skipped", () => {
    const { clock, advance, step, atEnding } = setup();
    advance(59_999);
    expect(isNicknameExpired(atEnding, clock)).toBe(false);
    advance(1);
    expect(isNicknameExpired(atEnding, clock)).toBe(true);
    expect(step(atEnding, { type: "SET_NICKNAME", nickname: "Late" })).toBe(atEnding);
    expect(step(atEnding, { type: "SKIP_NICKNAME" }).nickname).toBe("Player 1000");
  });

  it("reopening the app after the deadline: restored state is expired", () => {
    const { clock, advance, atEnding } = setup();
    const restored = JSON.parse(JSON.stringify(atEnding)) as RunState;
    advance(5 * 60_000);
    expect(isNicknameExpired(restored, clock)).toBe(true);
  });

  it("nickname is set once; nothing changes after results", () => {
    const { step, atEnding } = setup();
    const done = step(atEnding, { type: "SET_NICKNAME", nickname: "Kodee" });
    expect(step(done, { type: "SET_NICKNAME", nickname: "Other" })).toBe(done);
    expect(step(done, { type: "SKIP_NICKNAME" })).toBe(done);
    expect(step(done, { type: "REBOOT" })).toBe(done);
  });

  it("nickname actions are ignored before the ending", () => {
    const { step } = setup();
    const s = createRunState({ runId: "r", eventId: "e", sessionStartedAt: 0 });
    expect(step(s, { type: "SET_NICKNAME", nickname: "Kodee" })).toBe(s);
    expect(step(s, { type: "SKIP_NICKNAME" })).toBe(s);
  });

  it("nickname entry is not timed", () => {
    const { advance, step, atEnding } = setup();
    advance(30_000);
    const done = step(atEnding, { type: "SET_NICKNAME", nickname: "Kodee" });
    expect(done.accumulatedTimeMs).toBe(atEnding.accumulatedTimeMs);
    expect(done.activeStartedAt).toBeNull();
  });
});
