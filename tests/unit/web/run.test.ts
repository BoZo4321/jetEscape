import { describe, expect, it } from "vitest";
import { computerAt, createRunStore, roomIdAt, type RunStore } from "../../../apps/web/src/game/run";
import { DEFAULT_CONTENT, formatScore, sampleAnswer, maxScoreUnits, totalScoreUnits } from "../../../packages/shared/src";

const makeStore = (test = false) => {
  let now = 1_000_000;
  let n = 0;
  const store = createRunStore({
    clock: { now: () => now },
    random: () => 0.5,
    newId: () => `run-${++n}`,
    eventId: "test",
    test,
  });
  return { store, advance: (ms: number) => (now += ms) };
};

const answerActive = (store: RunStore, correct: boolean) => {
  const ch = store.activeChallenge();
  expect(ch).toBeDefined();
  for (const o of ch!.objectives)
    store.dispatch({ type: "SUBMIT", objectiveId: o.id, answer: sampleAnswer(ch!, o.id, correct, store.state.runId)! });
};

describe("room and computer mapping", () => {
  it("maps room indices 0–3 to intro, forest, pond, cave", () => {
    expect([0, 1, 2, 3].map((i) => roomIdAt(DEFAULT_CONTENT, i))).toEqual(["intro", "forest", "pond", "cave"]);
    expect(roomIdAt(DEFAULT_CONTENT, 4)).toBeUndefined();
  });

  it("maps the office computer and room slots to shared computer IDs", () => {
    expect(computerAt(DEFAULT_CONTENT, 0, -1)?.id).toBe("intro-info");
    expect(computerAt(DEFAULT_CONTENT, 1, 0)?.id).toBe("forest-1");
    expect(computerAt(DEFAULT_CONTENT, 2, 1)?.id).toBe("pond-2");
    expect(computerAt(DEFAULT_CONTENT, 3, 2)?.id).toBe("cave-3");
    expect(computerAt(DEFAULT_CONTENT, 1, 3)).toBeUndefined();
    expect(computerAt(DEFAULT_CONTENT, 1, -1)).toBeUndefined();
  });
});

describe("run store", () => {
  it("office door opens on START and the run enters the forest", () => {
    const { store } = makeStore();
    expect(store.isDoorOpen(0)).toBe(false);
    expect(store.dispatch({ type: "START" })).toBe(true);
    expect(store.isDoorOpen(0)).toBe(true);
    expect(store.isComputerDone(0, -1)).toBe(true);
    expect(store.state.currentRoom).toBe("forest");
  });

  it("ignored actions report no change", () => {
    const { store } = makeStore();
    const before = store.state;
    expect(store.dispatch({ type: "SKIP" })).toBe(false);
    expect(store.state).toBe(before);
  });

  it("times only the open challenge and locks the first answer", () => {
    const { store, advance } = makeStore();
    store.dispatch({ type: "START" });
    advance(10_000);
    store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(1, 0)!.id });
    advance(4000);
    expect(store.activeMs()).toBe(4000);
    answerActive(store, true);
    advance(5000);
    expect(store.activeMs()).toBe(4000);
    expect(store.dispatch({ type: "SKIP" })).toBe(false);
    expect(store.activeMs()).toBe(4000);
    expect(store.state.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 5000 });
    store.dispatch({ type: "CLOSE_FEEDBACK" });
    expect(store.roomProgress(1)).toBe(1);
    expect(store.isComputerDone(1, 0)).toBe(true);
    expect(store.isDoorOpen(1)).toBe(false);
  });

  it("opens the room door once every computer is done or skipped, then EXIT_ROOM moves on", () => {
    const { store } = makeStore();
    store.startAt(1);
    for (const q of [0, 1, 2]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(1, q)!.id });
      store.dispatch({ type: "SKIP" });
      store.dispatch({ type: "CLOSE_FEEDBACK" });
    }
    expect(store.roomProgress(1)).toBe(3);
    expect(store.isDoorOpen(1)).toBe(true);
    expect(store.dispatch({ type: "EXIT_ROOM" })).toBe(true);
    expect(store.state.currentRoom).toBe("pond");
    expect(store.isDoorOpen(2)).toBe(false);
  });

  it("startAt(room) begins a fresh test run inside that room", () => {
    const { store } = makeStore();
    store.dispatch({ type: "START" });
    const firstId = store.state.runId;
    store.startAt(3);
    expect(store.state.runId).not.toBe(firstId);
    expect(store.state.phase).toBe("room-exploration");
    expect(store.state.currentRoom).toBe("cave");
    expect(store.roomProgress(3)).toBe(0);
    store.startAt(0);
    expect(store.state.phase).toBe("intro");
    expect(store.isDoorOpen(0)).toBe(false);
  });
});

describe("cave rules", () => {
  const finishRoom = (store: RunStore, room: number, correct: boolean) => {
    for (const q of [0, 1, 2]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(room, q)!.id });
      for (;;) {
        answerActive(store, correct);
        store.dispatch({ type: "CLOSE_FEEDBACK" });
        if (store.state.phase !== "challenge-active") break;
      }
    }
  };

  it("the final computer unlocks only after computers 1 and 2", () => {
    const { store } = makeStore();
    store.startAt(3);
    expect(store.isUnlocked(3, 2)).toBe(false);
    expect(store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(3, 2)!.id })).toBe(false);
    for (const q of [0, 1]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(3, q)!.id });
      store.dispatch({ type: "SKIP" });
      store.dispatch({ type: "CLOSE_FEEDBACK" });
    }
    expect(store.isUnlocked(3, 2)).toBe(true);
  });

  it("the cave exit stays locked when all computers are done and opens after REBOOT with a good ending", () => {
    const { store } = makeStore();
    store.dispatch({ type: "START" });
    for (const room of [1, 2]) {
      finishRoom(store, room, true);
      store.dispatch({ type: "EXIT_ROOM" });
    }
    finishRoom(store, 3, true);
    expect(store.roomProgress(3)).toBe(3);
    expect(store.isDoorOpen(3)).toBe(false);
    expect(store.dispatch({ type: "REBOOT" })).toBe(true);
    expect(store.state.ending).toBe("hero");
    expect(store.isDoorOpen(3)).toBe(true);
  });

  it("a failed run keeps the cave exit locked", () => {
    const { store } = makeStore();
    store.dispatch({ type: "START" });
    for (const room of [1, 2]) {
      finishRoom(store, room, false);
      store.dispatch({ type: "EXIT_ROOM" });
    }
    finishRoom(store, 3, false);
    store.dispatch({ type: "REBOOT" });
    expect(store.state.ending).toBe("system-failure");
    expect(store.isDoorOpen(3)).toBe(false);
  });
});

describe("full score", () => {
  it("all correct answers in rooms 1–3 total exactly 100 (27 + 30 + 43)", () => {
    const { store } = makeStore();
    store.dispatch({ type: "START" });
    const perRoom: number[] = [];
    let before = 0;
    for (const room of [1, 2, 3]) {
      for (const q of [0, 1, 2]) {
        store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(room, q)!.id });
        for (;;) {
          answerActive(store, true);
          store.dispatch({ type: "CLOSE_FEEDBACK" });
          if (store.state.phase !== "challenge-active") break;
        }
      }
      const total = totalScoreUnits(Object.values(store.state.objectiveResults));
      perRoom.push(total - before);
      before = total;
      if (room < 3) store.dispatch({ type: "EXIT_ROOM" });
    }
    expect(perRoom.map(formatScore)).toEqual(["27.0", "30.0", "43.0"]);
    expect(formatScore(before)).toBe("100.0");
    expect(before).toBe(maxScoreUnits(DEFAULT_CONTENT.challenges));
  });
});

describe("test helpers", () => {
  const rebootFromCave = (store: RunStore) => {
    store.startAt(3, true);
    for (const q of [0, 1, 2]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(3, q)!.id });
      while (store.state.phase === "challenge-active") {
        store.dispatch({ type: "SKIP" });
        store.dispatch({ type: "CLOSE_FEEDBACK" });
      }
    }
  };

  it("startAt(3, true) skips forest and pond with real SKIPs so REBOOT works", () => {
    const { store } = makeStore(true);
    rebootFromCave(store);
    expect(store.state.currentRoom).toBe("cave");
    expect(store.roomProgress(1)).toBe(3);
    expect(store.roomProgress(2)).toBe(3);
    expect(store.dispatch({ type: "REBOOT" })).toBe(true);
    expect(store.state.ending).toBe("system-failure");
    expect(store.scoreUnits()).toBe(0);
  });

  it.each([
    [70_000, "survivor"],
    [40_000, "system-failure"],
    [90_000, "hero"],
  ] as const)("a score override of %i gives %s", (units, ending) => {
    const { store } = makeStore(true);
    rebootFromCave(store);
    expect(store.setScoreOverride(units)).toBe(true);
    store.dispatch({ type: "REBOOT" });
    expect(store.state.ending).toBe(ending);
    expect(store.scoreUnits()).toBe(units);
  });

  it("the override is refused outside TEST and cleared by a new run", () => {
    expect(makeStore(false).store.setScoreOverride(70_000)).toBe(false);
    const { store } = makeStore(true);
    store.setScoreOverride(70_000);
    expect(store.scoreOverridden()).toBe(true);
    store.reset();
    expect(store.scoreOverridden()).toBe(false);
    expect(store.scoreUnits()).toBe(0);
    expect(store.setScoreOverride(101_000)).toBe(false);
  });

  it("a full correct run without override ends as hero with 100.0", () => {
    const { store } = makeStore(true);
    store.dispatch({ type: "START" });
    for (const room of [1, 2, 3]) {
      for (const q of [0, 1, 2]) {
        store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(room, q)!.id });
        while (store.state.phase === "challenge-active") {
          answerActive(store, true);
          store.dispatch({ type: "CLOSE_FEEDBACK" });
        }
      }
      if (room < 3) store.dispatch({ type: "EXIT_ROOM" });
    }
    store.dispatch({ type: "REBOOT" });
    expect(store.state.ending).toBe("hero");
    expect(formatScore(store.scoreUnits())).toBe("100.0");
  });
});
