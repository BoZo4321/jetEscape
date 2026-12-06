import { describe, expect, it } from "vitest";
import {
  BUG_LINE,
  CHALLENGES,
  CORRECT,
  INCORRECT,
  binaryCode,
  computeObjectiveUnits,
  evaluateObjective,
  formatScore,
  sampleAnswer,
} from "../../../packages/shared/src";
import type { ObjectiveAnswer } from "../../../packages/shared/src";

const RUN = { runId: "run-42" };
const challenge = (id: string) => CHALLENGES.find((c) => c.id === id)!;
const evaluate = (challengeId: string, objectiveId: string, answer: unknown) =>
  evaluateObjective(challenge(challengeId), objectiveId, answer as ObjectiveAnswer, RUN);
/** Points for an answer, as the display shows them (one decimal, truncated). */
const points = (challengeId: string, objectiveId: string, answer: unknown): string => {
  const c = evaluate(challengeId, objectiveId, answer);
  const weight = challenge(challengeId).objectives.find((o) => o.id === objectiveId)!.weight;
  return formatScore(computeObjectiveUnits(weight, c!));
};

describe("quiz / Kotlin / choice objectives", () => {
  it("scores the picked option, all or nothing", () => {
    expect(evaluate("forest-quiz", "forest-quiz", { kind: "choice", choice: 1 })).toEqual(CORRECT);
    expect(evaluate("forest-quiz", "forest-quiz", { kind: "choice", choice: 0 })).toEqual(INCORRECT);
    expect(points("cave-kotlin-quiz", "cave-kotlin-quiz", { kind: "choice", choice: 1 })).toBe("10.0");
  });

  it("rejects options that do not exist and other answer kinds", () => {
    for (const a of [{ kind: "choice", choice: 4 }, { kind: "choice", choice: -1 }, { kind: "choice", choice: 1.5 }, { kind: "line", line: 1 }])
      expect(evaluate("forest-quiz", "forest-quiz", a)).toBeNull();
  });

  it("rejects an objective that does not belong to the challenge", () => {
    expect(evaluate("forest-quiz", "forest-binary", { kind: "choice", choice: 1 })).toBeNull();
  });

  it("rejects the old placeholder answers and malformed input", () => {
    for (const a of [{ kind: "placeholder", correct: true }, { kind: "unknown" }, null, "1"])
      expect(evaluate("forest-quiz", "forest-quiz", a)).toBeNull();
  });
});

describe("Binary Lock", () => {
  it("the code comes from the run ID: 1000–9999 and stable", () => {
    for (let i = 0; i < 2000; i++) {
      const code = binaryCode(`run-${i}`);
      expect(code).toBeGreaterThanOrEqual(1000);
      expect(code).toBeLessThanOrEqual(9999);
    }
    expect(binaryCode("run-42")).toBe(binaryCode("run-42"));
  });

  it("accepts exactly the run's code", () => {
    const code = String(binaryCode(RUN.runId));
    expect(evaluate("forest-binary", "forest-binary", { kind: "digits", digits: code })).toEqual(CORRECT);
    const other = code === "9999" ? "1000" : String(+code + 1);
    expect(evaluate("forest-binary", "forest-binary", { kind: "digits", digits: other })).toEqual(INCORRECT);
  });

  it("requires exactly four digits", () => {
    for (const digits of ["123", "12345", "12a4", ""])
      expect(evaluate("forest-binary", "forest-binary", { kind: "digits", digits })).toBeNull();
  });
});

describe("Call Stack: one share per frame in the right slot", () => {
  const frames = (...f: string[]) => ({ kind: "frames", frames: f });

  it("4/4 is 10 points, 2/4 is 5, 0/4 is 0", () => {
    expect(points("forest-call-stack", "forest-call-stack", frames("main", "load", "check", "validate"))).toBe("10.0");
    expect(points("forest-call-stack", "forest-call-stack", frames("main", "check", "load", "validate"))).toBe("5.0");
    expect(points("forest-call-stack", "forest-call-stack", frames("validate", "check", "load", "main"))).toBe("0.0");
  });

  it("the distractor frame counts as a wrong slot", () => {
    expect(evaluate("forest-call-stack", "forest-call-stack", frames("main", "load", "open", "validate"))).toEqual({ correct: 3, total: 4 });
  });

  it("rejects duplicate, unknown or missing frames", () => {
    for (const a of [frames("main", "main", "check", "validate"), frames("main", "load", "check", "exec"), frames("main", "load", "check"), frames("main", "load", "check", "validate", "open")])
      expect(evaluate("forest-call-stack", "forest-call-stack", a)).toBeNull();
  });
});

describe("Regex Firewall", () => {
  const verdicts = (...allow: boolean[]) => ({ kind: "verdicts", allow });
  const ALL_RIGHT = [true, false, true, false, false];

  it("classification is 1.2 points per correctly classified code", () => {
    for (let wrong = 0; wrong <= 5; wrong++) {
      const allow = ALL_RIGHT.map((v, i) => (i < wrong ? !v : v));
      const units = computeObjectiveUnits(6, evaluate("pond-regex", "pond-regex.classification", verdicts(...allow))!);
      expect(units).toBe((5 - wrong) * 1200);
    }
  });

  it("the rule is 6 points or zero", () => {
    expect(points("pond-regex", "pond-regex.pattern", { kind: "choice", choice: 0 })).toBe("6.0");
    expect(points("pond-regex", "pond-regex.pattern", { kind: "choice", choice: 1 })).toBe("0.0");
  });

  it("rejects the wrong number of verdicts", () => {
    expect(evaluate("pond-regex", "pond-regex.classification", verdicts(true, false))).toBeNull();
  });
});

describe("Merge Conflict: one share per resolved block", () => {
  const sides = (...s: string[]) => ({ kind: "sides", sides: s });

  it("3/3 is 13, 2/3 is 8.6 (8.666… never rounded up), 1/3 is 4.3", () => {
    expect(points("pond-merge", "pond-merge", sides("incoming", "yours", "yours"))).toBe("13.0");
    expect(points("pond-merge", "pond-merge", sides("yours", "yours", "yours"))).toBe("8.6");
    expect(computeObjectiveUnits(13, evaluate("pond-merge", "pond-merge", sides("yours", "yours", "yours"))!)).toBe(8666);
    expect(points("pond-merge", "pond-merge", sides("yours", "incoming", "yours"))).toBe("4.3");
  });

  it("rejects unknown sides and the wrong number of blocks", () => {
    expect(evaluate("pond-merge", "pond-merge", sides("incoming", "yours", "both"))).toBeNull();
    expect(evaluate("pond-merge", "pond-merge", sides("incoming", "yours"))).toBeNull();
  });
});

describe("Find & Fix Bug", () => {
  it("locate 5 and fix 8, each on its own", () => {
    expect(points("cave-bug-fix", "cave-bug-fix.locate", { kind: "line", line: BUG_LINE })).toBe("5.0");
    expect(points("cave-bug-fix", "cave-bug-fix.locate", { kind: "line", line: 0 })).toBe("0.0");
    expect(points("cave-bug-fix", "cave-bug-fix.fix", { kind: "choice", choice: 0 })).toBe("8.0");
    expect(evaluate("cave-bug-fix", "cave-bug-fix.locate", { kind: "line", line: 5 })).toBeNull();
  });
});

describe("Git Rescue: 5 points per goal, from replaying the commands", () => {
  const git = (goal: string, commands: number[]) =>
    points("cave-git-rescue", `cave-git-rescue.${goal}`, { kind: "commands", commands });

  it("switch, add, commit reaches all three goals", () => {
    for (const goal of ["branch", "stage", "commit"]) expect(git(goal, [1, 2, 3])).toBe("5.0");
  });

  it("committing on main stages but fails the branch commit", () => {
    expect([git("branch", [2, 3]), git("stage", [2, 3]), git("commit", [2, 3])]).toEqual(["0.0", "5.0", "0.0"]);
  });

  it("branch only, nothing at all", () => {
    expect([git("branch", [0, 1]), git("stage", [0, 1]), git("commit", [0, 1])]).toEqual(["5.0", "0.0", "0.0"]);
    expect(git("commit", [])).toBe("0.0");
  });

  it("commands after the stage ended are ignored", () => {
    expect(git("commit", [2, 3, 1, 2, 3])).toBe("0.0");
  });

  it("rejects unknown commands", () => {
    expect(evaluate("cave-git-rescue", "cave-git-rescue.branch", { kind: "commands", commands: [1, 6] })).toBeNull();
  });
});

describe("sample answers (tests and dev helpers)", () => {
  it("are fully right or fully wrong for every objective", () => {
    for (const c of CHALLENGES)
      for (const o of c.objectives) {
        const right = evaluateObjective(c, o.id, sampleAnswer(c, o.id, true, RUN.runId)!, RUN)!;
        const wrong = evaluateObjective(c, o.id, sampleAnswer(c, o.id, false, RUN.runId)!, RUN)!;
        expect(right.correct).toBe(right.total);
        expect(wrong.correct).toBe(0);
      }
  });
});
