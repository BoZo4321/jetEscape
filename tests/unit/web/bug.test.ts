import { describe, expect, it } from "vitest";
import { BUG_CODE, BUG_CORRECT_FIX, BUG_FIXES, BUG_LINE } from "../../../apps/web/src/game/minigames/bug";

const spec = (keys: number, power: number) => keys >= 3 && power >= 50;

const OPS: Record<string, (a: number, b: number) => boolean> = {
  ">=": (a, b) => a >= b,
  ">": (a, b) => a > b,
  "==": (a, b) => a === b,
  "<=": (a, b) => a <= b,
};

const condition = (line: string) => {
  const m = /if power (>=|>|==|<=) (\d+):/.exec(line);
  if (!m) throw new Error(`Unexpected line: ${line}`);
  const op = OPS[m[1]!]!;
  const n = Number(m[2]);
  return (power: number) => op(power, n);
};

const canEscape = (powerOk: (power: number) => boolean) => (keys: number, power: number) => {
  if (keys >= 3) {
    if (powerOk(power)) return true;
  }
  return false;
};

const grid = () => {
  const out: [number, number][] = [];
  for (let keys = 0; keys <= 5; keys++) for (let power = 0; power <= 100; power++) out.push([keys, power]);
  return out;
};

describe("Debugger can_escape", () => {
  it("the bug is on line 3 of the listing", () => {
    expect(BUG_LINE).toBe(2);
    expect(BUG_CODE[BUG_LINE]).toContain("power <= 50");
  });

  it("the original code breaks the spec", () => {
    const f = canEscape(condition(BUG_CODE[BUG_LINE]));
    expect(grid().some(([k, p]) => f(k, p) !== spec(k, p))).toBe(true);
  });

  it("fix A matches the spec for keys 0..5 and power 0..100", () => {
    const f = canEscape(condition(BUG_FIXES[BUG_CORRECT_FIX]));
    for (const [k, p] of grid()) expect(f(k, p)).toBe(spec(k, p));
  });

  it("fix B fails at power = 50", () => {
    const f = canEscape(condition(BUG_FIXES[1]));
    expect(f(3, 50)).toBe(false);
    expect(spec(3, 50)).toBe(true);
  });

  it("fix C only works at exactly 50", () => {
    const f = canEscape(condition(BUG_FIXES[2]));
    expect(f(3, 51)).toBe(false);
    expect(spec(3, 51)).toBe(true);
  });
});
