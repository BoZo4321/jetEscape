import { beforeEach, describe, expect, it } from "vitest";
import { closeFeedback, skipActive, submitActive } from "../../../apps/web/src/game/flow";
import { run } from "../../../apps/web/src/game/run";

const RIGHT = { kind: "choice", choice: 1 } as const;
const WRONG = { kind: "choice", choice: 0 } as const;
const open = (q: number) => run.dispatch({ type: "OPEN_COMPUTER", computerId: run.computerFor(1, q)!.id });

describe("challenge flow over the run store", () => {
  beforeEach(() => run.startAt(1));

  it("submit locks the active quiz once; a second submit changes nothing", () => {
    open(0);
    expect(submitActive(RIGHT)).toBe(true);
    expect(run.state.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 5000 });
    expect(run.state.phase).toBe("challenge-feedback");
    expect(submitActive(WRONG)).toBe(false);
    expect(run.state.objectiveResults["forest-quiz"]?.scoreUnits).toBe(5000);
  });

  it("a wrong answer locks zero", () => {
    open(0);
    submitActive(WRONG);
    expect(run.state.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 0 });
  });

  it("skip closes the challenge at zero and close returns to the room", () => {
    open(0);
    expect(skipActive()).toBe(true);
    expect(run.state.objectiveResults["forest-quiz"]?.status).toBe("skipped");
    expect(closeFeedback()).toBe(true);
    expect(run.state.phase).toBe("room-exploration");
    expect(run.isComputerDone(1, 0)).toBe(true);
  });

  it("an answer that does not fit the challenge is ignored", () => {
    open(0);
    expect(submitActive({ kind: "choice", choice: 9 })).toBe(false);
    expect(submitActive({ kind: "digits", digits: "1234" })).toBe(false);
    expect(run.state.objectiveResults["forest-quiz"]?.status).toBe("pending");
  });

  it("call stack 2/4 earns 5 points", () => {
    open(2);
    expect(submitActive({ kind: "frames", frames: ["main", "check", "load", "validate"] })).toBe(true);
    expect(run.state.objectiveResults["forest-call-stack"]).toMatchObject({ status: "locked", scoreUnits: 5000 });
  });

  it("does nothing without an open challenge", () => {
    expect(submitActive(RIGHT)).toBe(false);
    expect(skipActive()).toBe(false);
    expect(closeFeedback()).toBe(false);
  });
});
