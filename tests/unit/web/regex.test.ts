import { beforeEach, describe, expect, it } from "vitest";
import { submitObjective } from "../../../apps/web/src/game/flow";
import { REGEX_CODES, REGEX_CORRECT_RULE, REGEX_RULES, countCorrectCodes } from "../../../apps/web/src/game/minigames/regex";
import { run } from "../../../apps/web/src/game/run";

describe("Regex Firewall data", () => {
  it("expected verdicts match rule A for all 5 codes", () => {
    const ruleA = new RegExp(REGEX_RULES[REGEX_CORRECT_RULE]);
    for (const [code, verdict] of REGEX_CODES) expect(ruleA.test(code)).toBe(verdict === 1);
  });

  it("rule B wrongly accepts ABC123 and AB12", () => {
    const ruleB = new RegExp(REGEX_RULES[1]);
    expect(ruleB.test("ABC123")).toBe(true);
    expect(ruleB.test("AB12")).toBe(true);
  });

  it("rule C rejects the valid codes", () => {
    const ruleC = new RegExp(REGEX_RULES[2]);
    expect(ruleC.test("AB123")).toBe(false);
    expect(ruleC.test("XY987")).toBe(false);
  });

  it("counts correctly classified codes", () => {
    expect(countCorrectCodes([1, 0, 1, 0, 0])).toBe(5);
    expect(countCorrectCodes([1, 1, 1, 1, 0])).toBe(3);
    expect(countCorrectCodes([null, null, null, null, null])).toBe(0);
  });
});

describe("Regex objectives are locked separately", () => {
  beforeEach(() => {
    run.startAt(2);
    run.dispatch({ type: "OPEN_COMPUTER", computerId: run.computerFor(2, 1)!.id });
  });

  it("classification and pattern score independently", () => {
    // 3 of 5 codes right: 3 × 1.2 = 3.6 points.
    expect(submitObjective("classification", { kind: "verdicts", allow: [true, true, true, true, false] })).toBe(true);
    expect(run.state.phase).toBe("challenge-active");
    expect(submitObjective("pattern", { kind: "choice", choice: REGEX_CORRECT_RULE })).toBe(true);
    expect(run.state.objectiveResults["pond-regex.classification"]).toMatchObject({ status: "locked", scoreUnits: 3600 });
    expect(run.state.objectiveResults["pond-regex.pattern"]).toMatchObject({ status: "locked", scoreUnits: 6000 });
    expect(run.state.phase).toBe("challenge-feedback");
  });

  it("an unknown objective is ignored", () => {
    expect(submitObjective("nope", { kind: "choice", choice: 0 })).toBe(false);
  });
});
