import { describe, expect, it } from "vitest";
import { LB_KEY, addLb, getLb, sortLb, type LbStorage } from "../../../apps/web/src/game/leaderboard";

const memory = (): LbStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe("local leaderboard", () => {
  it("90.0 at 05:00 ranks above 90.0 at 06:00", () => {
    const s = memory();
    addLb("slow", 90_000, 360_000, s);
    const { list, rank } = addLb("fast", 90_000, 300_000, s);
    expect(list.map((e) => e[0])).toEqual(["fast", "slow"]);
    expect(rank).toBe(0);
  });

  it("sorts by score desc, then time asc, ties keep save order", () => {
    expect(
      sortLb([
        ["a", 61, 100],
        ["b", 96, 500],
        ["c", 61, 100],
        ["d", 84.5, 50],
      ]).map((e) => e[0]),
    ).toEqual(["b", "d", "a", "c"]);
  });

  it("stores [name, score, timeMs] under bb_lb3 and starts empty", () => {
    const s = memory();
    expect(getLb(s)).toEqual([]);
    expect(addLb("kodee", 72_500, 401_000, s).rank).toBe(0);
    expect(JSON.parse(s.data.get(LB_KEY)!)).toEqual([["kodee", 72.5, 401_000]]);
  });

  it("ignores corrupt storage", () => {
    const s = memory();
    s.setItem(LB_KEY, "{oops");
    expect(getLb(s)).toEqual([]);
    s.setItem(LB_KEY, JSON.stringify([["ok", 50, 1000], ["bad"], 7]));
    expect(getLb(s)).toEqual([["ok", 50, 1000]]);
  });
});
