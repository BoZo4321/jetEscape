import { describe, expect, it } from "vitest";
import { STACK_ANSWER, STACK_CHOICES, countCorrectFrames } from "../../../apps/web/src/game/minigames/stack";

describe("Call Stack frame count", () => {
  it("counts frames in the correct slot, bottom to top", () => {
    expect(countCorrectFrames(["main", "load", "check", "validate"])).toBe(4);
    expect(countCorrectFrames(["main", "check", "load", "validate"])).toBe(2);
    expect(countCorrectFrames(["validate", "check", "load", "main"])).toBe(0);
  });

  it("does not count empty slots or the distractor", () => {
    expect(countCorrectFrames(["main", null, null, null])).toBe(1);
    expect(countCorrectFrames(["main", "load", "open", "validate"])).toBe(3);
  });

  it("offers every answer frame plus open() as a distractor", () => {
    expect([...STACK_CHOICES].sort()).toEqual([...STACK_ANSWER, "open"].sort());
  });
});
