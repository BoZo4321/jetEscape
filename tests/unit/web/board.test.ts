import { describe, expect, it } from "vitest";
import type { LeaderboardEntry } from "../../../apps/web/src/api/types";
import { entryKey, freshKeys, leaderboardUrl, myNickname, scoreText, timeText } from "../../../apps/web/src/board/board";

const entry = (nickname: string, createdAt: string, score = 50): LeaderboardEntry => ({
  nickname,
  score,
  timeMs: 61_000,
  ending: "survivor",
  createdAt,
});

describe("booth and leaderboard boards", () => {
  it("the first poll highlights nothing, later polls only the new runs", () => {
    const a = entry("Ana", "2026-12-06T10:00:00Z");
    const b = entry("Bo", "2026-12-06T10:01:00Z");
    expect(freshKeys(null, [a, b]).size).toBe(0);
    const known = new Set([entryKey(a)]);
    expect([...freshKeys(known, [b, a])]).toEqual([entryKey(b)]);
  });

  it("the same nickname at another time is a different run", () => {
    expect(entryKey(entry("Ana", "t1"))).not.toBe(entryKey(entry("Ana", "t2")));
  });

  it("shows scores truncated to one decimal, like the game", () => {
    expect(scoreText(90.666)).toBe("90.6");
    expect(scoreText(8.666)).toBe("8.6");
    expect(scoreText(100)).toBe("100.0");
    expect(scoreText(59.999)).toBe("59.9");
  });

  it("formats time as mm:ss", () => {
    expect(timeText(61_000)).toBe("01:01");
    expect(timeText(0)).toBe("00:00");
  });

  it("links players to /leaderboard with their stored name, never to /admin", () => {
    const url = leaderboardUrl("Ana 2 & <b>");
    expect(url.startsWith("/leaderboard?me=")).toBe(true);
    expect(url).not.toContain("admin");
    expect(myNickname(url.slice(url.indexOf("?")))).toBe("Ana 2 & <b>");
    expect(myNickname("")).toBeNull();
    expect(myNickname("?me=%20%20")).toBeNull();
  });
});
