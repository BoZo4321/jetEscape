import { describe, expect, it } from "vitest";
import { CHALLENGES, COMPUTERS, ROOMS } from "../../../packages/shared/src";
import type { RoomId } from "../../../packages/shared/src";

const roomTotal = (room: RoomId): number =>
  CHALLENGES.filter((c) => c.room === room)
    .flatMap((c) => c.objectives)
    .reduce((sum, o) => sum + o.weight, 0);

describe("challenge weights (brief §6)", () => {
  it("total is 100", () => {
    const total = CHALLENGES.flatMap((c) => c.objectives).reduce((s, o) => s + o.weight, 0);
    expect(total).toBe(100);
  });

  it.each([
    ["intro", 0],
    ["forest", 27],
    ["pond", 30],
    ["cave", 43],
  ] as const)("%s totals %i", (room, expected) => {
    expect(roomTotal(room)).toBe(expected);
  });

  it("has 10 scored challenges on 9 scored computers", () => {
    expect(CHALLENGES).toHaveLength(10);
    expect(COMPUTERS.filter((c) => c.stages.length > 0)).toHaveLength(9);
  });

  it("every scored room has 3 computers, intro has 1", () => {
    const counts = Object.fromEntries(ROOMS.map((r) => [r.id, r.computers.length]));
    expect(counts).toEqual({ intro: 1, forest: 3, pond: 3, cave: 3 });
  });

  it("every challenge is placed on exactly one computer, in its own room", () => {
    const placed = COMPUTERS.flatMap((c) => c.stages.map((s) => ({ s, room: c.room })));
    expect(placed.map((p) => p.s).sort()).toEqual(CHALLENGES.map((c) => c.id).sort());
    for (const p of placed) {
      expect(CHALLENGES.find((c) => c.id === p.s)?.room).toBe(p.room);
    }
  });

  it("final cave computer: Git first, Kotlin last, unlocks after cave-1 and cave-2", () => {
    const final = COMPUTERS.find((c) => c.id === "cave-3");
    expect(final?.stages).toEqual(["cave-git-rescue", "cave-kotlin-quiz"]);
    expect(final?.unlockAfter).toEqual(["cave-1", "cave-2"]);
  });

  it("objective IDs are unique", () => {
    const ids = CHALLENGES.flatMap((c) => c.objectives.map((o) => o.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
