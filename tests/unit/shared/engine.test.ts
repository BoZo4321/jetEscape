import { describe, expect, it } from "vitest";
import { answerFor } from "./answers";
import {
  CHALLENGES,
  createRunState,
  gameReducer as rawReducer,
} from "../../../packages/shared/src";
import type { GameAction, GameConfig, RunState } from "../../../packages/shared/src";

const RUN_ID = "r1";
const right = (id: string) => answerFor(id, true, RUN_ID);
const wrong = (id: string) => answerFor(id, false, RUN_ID);

const ENV = { clock: { now: () => 0 }, random: () => 0.5 };
const gameReducer = (s: RunState, a: GameAction): RunState => rawReducer(s, a, ENV);

const fresh = (config?: GameConfig): RunState =>
  createRunState({ runId: "r1", eventId: "e1", sessionStartedAt: 0 }, undefined, config);

const play = (state: RunState, ...actions: GameAction[]): RunState =>
  actions.reduce((s, a) => gameReducer(s, a), state);

const objectivesOf = (challengeId: string): string[] =>
  CHALLENGES.find((c) => c.id === challengeId)!.objectives.map((o) => o.id);

/** Open a computer and answer every objective of every stage. */
const solve = (state: RunState, computerId: string, stages: string[], correct = true): RunState => {
  let s = gameReducer(state, { type: "OPEN_COMPUTER", computerId });
  for (const stage of stages) {
    for (const id of objectivesOf(stage)) {
      s = gameReducer(s, { type: "SUBMIT", objectiveId: id, answer: answerFor(id, correct, RUN_ID) });
    }
    s = gameReducer(s, { type: "CLOSE_FEEDBACK" });
  }
  return s;
};

const skip = (state: RunState, computerId: string, stageCount = 1): RunState => {
  let s = gameReducer(state, { type: "OPEN_COMPUTER", computerId });
  for (let i = 0; i < stageCount; i++) s = play(s, { type: "SKIP" }, { type: "CLOSE_FEEDBACK" });
  return s;
};

const clearForest = (s: RunState) =>
  solve(solve(solve(s, "forest-1", ["forest-quiz"]), "forest-2", ["forest-binary"]), "forest-3", ["forest-call-stack"]);
const clearPond = (s: RunState) =>
  solve(solve(solve(s, "pond-1", ["pond-quiz"]), "pond-2", ["pond-regex"]), "pond-3", ["pond-merge"]);

/** Fresh run standing in the cave with forest and pond fully correct (57 points). */
const inCave = (config?: GameConfig): RunState => {
  const s = play(clearForest(play(fresh(config), { type: "START" })), { type: "EXIT_ROOM" });
  return play(clearPond(s), { type: "EXIT_ROOM" });
};

describe("flow", () => {
  it("starts in intro and START enters the forest", () => {
    const s0 = fresh();
    expect(s0).toMatchObject({ phase: "intro", currentRoom: "intro", completionStatus: "in-progress", ending: null });
    expect(gameReducer(s0, { type: "START" })).toMatchObject({ phase: "room-exploration", currentRoom: "forest" });
  });

  it("open -> submit -> feedback -> close returns to the room", () => {
    let s = play(fresh(), { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    expect(s).toMatchObject({ phase: "challenge-active", activeComputerId: "forest-1", activeStage: 0 });
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") });
    expect(s.phase).toBe("challenge-feedback");
    expect(s.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 5_000 });
    s = gameReducer(s, { type: "CLOSE_FEEDBACK" });
    expect(s).toMatchObject({ phase: "room-exploration", activeComputerId: null, activeStage: null });
  });

  it("multi-objective challenge stays active until every objective is answered", () => {
    let s = play(clearForest(play(fresh(), { type: "START" })), { type: "EXIT_ROOM" }, {
      type: "OPEN_COMPUTER",
      computerId: "pond-2",
    });
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: right("pond-regex.classification") });
    expect(s.phase).toBe("challenge-active");
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.pattern", answer: wrong("pond-regex.pattern") });
    expect(s.phase).toBe("challenge-feedback");
  });

  it("skip zeroes every open objective of the active challenge", () => {
    let s = play(clearForest(play(fresh(), { type: "START" })), { type: "EXIT_ROOM" }, {
      type: "OPEN_COMPUTER",
      computerId: "pond-2",
    });
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: right("pond-regex.classification") });
    s = gameReducer(s, { type: "SKIP" });
    expect(s.phase).toBe("challenge-feedback");
    expect(s.objectiveResults["pond-regex.classification"]).toMatchObject({ status: "locked", scoreUnits: 6_000 });
    expect(s.objectiveResults["pond-regex.pattern"]).toMatchObject({ status: "skipped", scoreUnits: 0 });
  });

  it("final cave computer runs Git first, then Kotlin, then returns to the room", () => {
    let s = solve(solve(inCave(), "cave-1", ["cave-quiz"]), "cave-2", ["cave-bug-fix"]);
    s = gameReducer(s, { type: "OPEN_COMPUTER", computerId: "cave-3" });
    expect(s).toMatchObject({ phase: "challenge-active", activeStage: 0 });
    for (const id of objectivesOf("cave-git-rescue")) {
      s = gameReducer(s, { type: "SUBMIT", objectiveId: id, answer: right(id) });
    }
    s = gameReducer(s, { type: "CLOSE_FEEDBACK" });
    expect(s).toMatchObject({ phase: "challenge-active", activeComputerId: "cave-3", activeStage: 1 });
    s = play(s, { type: "SUBMIT", objectiveId: "cave-kotlin-quiz", answer: right("cave-kotlin-quiz") }, { type: "CLOSE_FEEDBACK" });
    expect(s).toMatchObject({ phase: "room-exploration", activeComputerId: null });
  });

  it("full perfect run ends as Hero", () => {
    let s = solve(solve(inCave(), "cave-1", ["cave-quiz"]), "cave-2", ["cave-bug-fix"]);
    s = solve(s, "cave-3", ["cave-git-rescue", "cave-kotlin-quiz"]);
    s = gameReducer(s, { type: "REBOOT" });
    expect(s).toMatchObject({ phase: "ending", completionStatus: "finished", ending: "hero" });
  });

  it("skipping the whole cave (57 points) ends as System Failure", () => {
    const s = play(skip(skip(skip(inCave(), "cave-1"), "cave-2"), "cave-3", 2), { type: "REBOOT" });
    expect(s.ending).toBe("system-failure");
  });

  it("forest + pond + cave quiz + bug fix (75 points) ends as Survivor", () => {
    let s = solve(solve(inCave(), "cave-1", ["cave-quiz"]), "cave-2", ["cave-bug-fix"]);
    s = play(skip(s, "cave-3", 2), { type: "REBOOT" });
    expect(s.ending).toBe("survivor");
  });

  it("uses ending thresholds from the run's frozen config", () => {
    const config = { endings: { survivorThresholdPercent: 50, heroThresholdPercent: 80 }, nicknameTimeoutMs: 60_000 };
    // 57 points: System Failure by default, Survivor with a 50% threshold
    const s = play(skip(skip(skip(inCave(config), "cave-1"), "cave-2"), "cave-3", 2), { type: "REBOOT" });
    expect(s.ending).toBe("survivor");
  });
});

describe("only one computer at a time", () => {
  it("cannot open another computer while one is active", () => {
    const s = play(fresh(), { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "forest-2" })).toBe(s);
  });

  it("cannot open another computer while feedback is shown", () => {
    const s = play(
      fresh(),
      { type: "START" },
      { type: "OPEN_COMPUTER", computerId: "forest-1" },
      { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") },
    );
    expect(s.phase).toBe("challenge-feedback");
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "forest-2" })).toBe(s);
  });
});

describe("locked exit", () => {
  it("exit stays closed until every computer in the room is done", () => {
    let s = play(fresh(), { type: "START" });
    expect(gameReducer(s, { type: "EXIT_ROOM" })).toBe(s);
    s = solve(s, "forest-1", ["forest-quiz"]);
    s = solve(s, "forest-2", ["forest-binary"]);
    expect(gameReducer(s, { type: "EXIT_ROOM" })).toBe(s);
    s = skip(s, "forest-3");
    expect(gameReducer(s, { type: "EXIT_ROOM" }).currentRoom).toBe("pond");
  });

  it("wrong answers do not block the exit", () => {
    let s = play(fresh(), { type: "START" });
    s = solve(s, "forest-1", ["forest-quiz"], false);
    s = solve(s, "forest-2", ["forest-binary"], false);
    s = solve(s, "forest-3", ["forest-call-stack"], false);
    expect(gameReducer(s, { type: "EXIT_ROOM" }).currentRoom).toBe("pond");
  });

  it("exit is not possible from inside a challenge or feedback", () => {
    let s = play(fresh(), { type: "START" });
    s = solve(solve(s, "forest-1", ["forest-quiz"]), "forest-2", ["forest-binary"]);
    s = play(s, { type: "OPEN_COMPUTER", computerId: "forest-3" });
    expect(gameReducer(s, { type: "EXIT_ROOM" })).toBe(s);
    s = gameReducer(s, { type: "SKIP" });
    expect(s.phase).toBe("challenge-feedback");
    expect(gameReducer(s, { type: "EXIT_ROOM" })).toBe(s);
  });

  it("cave has no exit: EXIT_ROOM is ignored even when everything is done", () => {
    let s = skip(skip(skip(inCave(), "cave-1"), "cave-2"), "cave-3", 2);
    expect(gameReducer(s, { type: "EXIT_ROOM" })).toBe(s);
  });
});

describe("final cave computer lock", () => {
  it("is locked while cave-1 and cave-2 are open", () => {
    const s = inCave();
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "cave-3" })).toBe(s);
  });

  it("is still locked with only one of them done", () => {
    let s = solve(inCave(), "cave-1", ["cave-quiz"]);
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "cave-3" })).toBe(s);
    s = skip(inCave(), "cave-2");
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "cave-3" })).toBe(s);
  });

  it("unlocks once both are solved or skipped", () => {
    const s = skip(solve(inCave(), "cave-1", ["cave-quiz"], false), "cave-2");
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "cave-3" }).phase).toBe("challenge-active");
  });
});

describe("reboot", () => {
  it("is not possible before the final computer is done", () => {
    let s = inCave();
    expect(gameReducer(s, { type: "REBOOT" })).toBe(s);
    s = skip(skip(s, "cave-1"), "cave-2");
    expect(gameReducer(s, { type: "REBOOT" })).toBe(s);
    // Git done, Kotlin still open
    s = play(s, { type: "OPEN_COMPUTER", computerId: "cave-3" }, { type: "SKIP" }, { type: "CLOSE_FEEDBACK" });
    expect(s.phase).toBe("challenge-active");
    expect(gameReducer(s, { type: "REBOOT" })).toBe(s);
  });

  it("is not possible outside the cave", () => {
    const s = clearForest(play(fresh(), { type: "START" }));
    expect(gameReducer(s, { type: "REBOOT" })).toBe(s);
  });
});

describe("actions that make no sense leave the state unchanged", () => {
  it("SUBMIT / SKIP / CLOSE_FEEDBACK with no computer open", () => {
    const s = play(fresh(), { type: "START" });
    expect(gameReducer(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") })).toBe(s);
    expect(gameReducer(s, { type: "SKIP" })).toBe(s);
    expect(gameReducer(s, { type: "CLOSE_FEEDBACK" })).toBe(s);
  });

  it("everything except START is ignored in the intro", () => {
    const s = fresh();
    const actions: GameAction[] = [
      { type: "OPEN_COMPUTER", computerId: "intro-info" },
      { type: "OPEN_COMPUTER", computerId: "forest-1" },
      { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") },
      { type: "SKIP" },
      { type: "CLOSE_FEEDBACK" },
      { type: "EXIT_ROOM" },
      { type: "REBOOT" },
    ];
    for (const a of actions) expect(gameReducer(s, a)).toBe(s);
  });

  it("START twice is ignored", () => {
    const s = play(fresh(), { type: "START" });
    expect(gameReducer(s, { type: "START" })).toBe(s);
  });

  it("opening a computer from another room, an unknown one, or a done one", () => {
    let s = play(fresh(), { type: "START" });
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "pond-1" })).toBe(s);
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "nope" })).toBe(s);
    s = solve(s, "forest-1", ["forest-quiz"]);
    expect(gameReducer(s, { type: "OPEN_COMPUTER", computerId: "forest-1" })).toBe(s);
  });

  it("SUBMIT for an objective of a different challenge", () => {
    const s = play(fresh(), { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    expect(gameReducer(s, { type: "SUBMIT", objectiveId: "forest-binary", answer: right("forest-binary") })).toBe(s);
  });

  it("second SUBMIT for the same objective does not change points", () => {
    let s = play(clearForest(play(fresh(), { type: "START" })), { type: "EXIT_ROOM" }, {
      type: "OPEN_COMPUTER",
      computerId: "pond-2",
    });
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: wrong("pond-regex.classification") });
    expect(gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: right("pond-regex.classification") })).toBe(s);
  });

  it("SUBMIT while feedback is shown is ignored", () => {
    const s = play(
      fresh(),
      { type: "START" },
      { type: "OPEN_COMPUTER", computerId: "forest-1" },
      { type: "SUBMIT", objectiveId: "forest-quiz", answer: wrong("forest-quiz") },
    );
    expect(gameReducer(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") })).toBe(s);
    expect(gameReducer(s, { type: "SKIP" })).toBe(s);
  });

  it("SUBMIT with a malformed answer is ignored", () => {
    const s = play(fresh(), { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    const bad = { kind: "binary", digits: "2026" } as unknown as ObjectiveAnswer;
    expect(gameReducer(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: bad })).toBe(s);
  });

  it("stores the first answer only", () => {
    let s = play(clearForest(play(fresh(), { type: "START" })), { type: "EXIT_ROOM" }, { type: "OPEN_COMPUTER", computerId: "pond-2" });
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: wrong("pond-regex.classification") });
    s = gameReducer(s, { type: "SUBMIT", objectiveId: "pond-regex.classification", answer: right("pond-regex.classification") });
    expect(s.answers["pond-regex.classification"]).toEqual(wrong("pond-regex.classification"));
  });

  it("every action after the ending is ignored", () => {
    let s = play(skip(skip(skip(inCave(), "cave-1"), "cave-2"), "cave-3", 2), { type: "REBOOT" });
    expect(s.phase).toBe("ending");
    for (const a of [
      { type: "START" },
      { type: "OPEN_COMPUTER", computerId: "cave-1" },
      { type: "SKIP" },
      { type: "CLOSE_FEEDBACK" },
      { type: "EXIT_ROOM" },
      { type: "REBOOT" },
    ] as GameAction[]) {
      expect(gameReducer(s, a)).toBe(s);
    }
  });

  it("reducer never mutates the input state", () => {
    const s = play(fresh(), { type: "START" }, { type: "OPEN_COMPUTER", computerId: "forest-1" });
    const snapshot = structuredClone(s);
    gameReducer(s, { type: "SUBMIT", objectiveId: "forest-quiz", answer: right("forest-quiz") });
    expect(s).toEqual(snapshot);
  });
});
