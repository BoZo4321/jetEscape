import { describe, expect, it } from "vitest";
import { toBCD } from "../../../apps/web/src/game/minigames/binary";
import { binaryCode } from "../../../packages/shared/src";

describe("Binary Lock BCD", () => {
  it("encodes each digit as one 4-bit group", () => {
    expect(toBCD(2026)).toEqual(["0010", "0000", "0010", "0110"]);
    expect(toBCD(9015)).toEqual(["1001", "0000", "0001", "0101"]);
  });

  it("run codes have 4 digits and every group is 0000–1001", () => {
    for (let k = 0; k < 1000; k++) {
      const n = binaryCode(`run-${k}-${Math.random()}`);
      expect(n).toBeGreaterThanOrEqual(1000);
      expect(n).toBeLessThanOrEqual(9999);
      const groups = toBCD(n);
      expect(groups).toHaveLength(4);
      for (const g of groups) {
        expect(g).toMatch(/^[01]{4}$/);
        expect(parseInt(g, 2)).toBeLessThanOrEqual(9);
      }
    }
  });
});
