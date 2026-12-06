import { beforeEach, describe, expect, it } from "vitest";
import { closeFeedback, skipActive, submitActive } from "../../../apps/web/src/game/flow";
import { run } from "../../../apps/web/src/game/run";

const open = (q: number) => run.dispatch({ type: "OPEN_COMPUTER", computerId: run.computerFor(1, q)!.id });

describe("challenge flow over the run store", () => {
  beforeEach(() => run.startAt(1));

  it("submit locks the active quiz once; a second submit changes nothing", () => {
    open(0);
    expect(submitActive(true)).toBe(true);
    expect(run.state.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 5000 });
    expect(run.state.phase).toBe("challenge-feedback");
    expect(submitActive(false)).toBe(false);
    expect(run.state.objectiveResults["forest-quiz"]?.scoreUnits).toBe(5000);
  });

  it("a wrong answer locks zero", () => {
    open(0);
    submitActive(false);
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

  it("does nothing without an open challenge", () => {
    expect(submitActive(true)).toBe(false);
    expect(skipActive()).toBe(false);
    expect(closeFeedback()).toBe(false);
  });
});
