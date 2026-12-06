import { describe, expect, it } from "vitest";
import { randomCode, toBCD } from "../../../apps/web/src/game/minigames/binary";

describe("Binary Lock BCD", () => {
  it("encodes each digit as one 4-bit group", () => {
    expect(toBCD(2026)).toEqual(["0010", "0000", "0010", "0110"]);
    expect(toBCD(9015)).toEqual(["1001", "0000", "0001", "0101"]);
  });

  it("random codes have 4 digits and every group is 0000–1001", () => {
    for (let k = 0; k < 1000; k++) {
      const n = randomCode(Math.random);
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

  it("covers the edges of the random range", () => {
    expect(randomCode(() => 0)).toBe(1000);
    expect(randomCode(() => 0.99999999)).toBe(9999);
  });
});
