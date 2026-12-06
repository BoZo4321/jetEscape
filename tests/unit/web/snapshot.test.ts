import { describe, expect, it } from "vitest";
import { activeTimeMs, sampleAnswer, type RunState } from "../../../packages/shared/src";
import { startPersistence } from "../../../apps/web/src/game/persist";
import { createRunStore } from "../../../apps/web/src/game/run";
import { SNAPSHOT_KEY, canContinue, createSnapshotStore, isResumable, type SnapshotStorage } from "../../../apps/web/src/persistence/snapshot";

const memoryStorage = (): SnapshotStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};

const makeStore = () => {
  let now = 1_000_000;
  let n = 0;
  const store = createRunStore({ clock: { now: () => now }, random: () => 0.5, newId: () => `run-${++n}`, eventId: "ev" });
  return { store, advance: (ms: number) => (now += ms), now: () => now };
};

/** A run standing in the forest with the quiz open. */
const withOpenQuiz = () => {
  const t = makeStore();
  t.store.dispatch({ type: "START" });
  t.store.dispatch({ type: "OPEN_COMPUTER", computerId: "forest-1" });
  return t;
};

describe("snapshot store", () => {
  it("saves and loads a run", () => {
    const { store } = withOpenQuiz();
    const snaps = createSnapshotStore(memoryStorage());
    expect(snaps.save(store.state, 123)).toBe(true);
    const loaded = snaps.load();
    expect(loaded?.savedAt).toBe(123);
    expect(loaded?.state).toEqual(store.state);
  });

  it("keeps the game going when storage fails (private mode, full, blocked)", () => {
    const { store } = withOpenQuiz();
    const broken: SnapshotStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    const snaps = createSnapshotStore(broken);
    expect(snaps.save(store.state, 1)).toBe(false);
    expect(snaps.load()).toBeNull();
    expect(() => snaps.clear()).not.toThrow();
    const none = createSnapshotStore(null);
    expect(none.save(store.state, 1)).toBe(false);
    expect(none.load()).toBeNull();
  });

  it("drops corrupt or outdated snapshots", () => {
    const { store } = withOpenQuiz();
    const storage = memoryStorage();
    const snaps = createSnapshotStore(storage);
    storage.setItem(SNAPSHOT_KEY, "{not json");
    expect(snaps.load()).toBeNull();
    expect(storage.data.has(SNAPSHOT_KEY)).toBe(false);
    storage.setItem(SNAPSHOT_KEY, JSON.stringify({ format: 1, savedAt: 1, state: { ...store.state, challengeVersion: "0.1.0-placeholder" } }));
    expect(snaps.load()).toBeNull();
    expect(storage.data.has(SNAPSHOT_KEY)).toBe(false);
  });

  it("only runs between intro and results are offered", () => {
    const { store } = makeStore();
    expect(isResumable(store.state)).toBe(false); // intro
    store.dispatch({ type: "START" });
    expect(isResumable(store.state)).toBe(true);
    expect(isResumable({ ...store.state, phase: "results" } as RunState)).toBe(false);
  });
});

describe("continuing a stored run", () => {
  it("an open challenge comes back open and its time kept running while closed", () => {
    const first = withOpenQuiz();
    first.advance(7_000);
    const savedAt = first.now();
    const snaps = createSnapshotStore(memoryStorage());
    snaps.save(first.store.state, savedAt);

    const second = makeStore(); // the reloaded page
    second.advance(7_000 + 120_000); // same wall clock: 2 minutes closed
    const loaded = snaps.load()!;
    second.store.restore(loaded.state, loaded.savedAt);
    expect(second.store.state.phase).toBe("challenge-active");
    expect(second.store.state.activeComputerId).toBe("forest-1");
    expect(second.store.state.runId).toBe(first.store.state.runId);
    expect(activeTimeMs(second.store.state, { now: second.now })).toBe(127_000);
  });

  it("a locked answer stays locked and is not scored again", () => {
    const first = withOpenQuiz();
    const ch = first.store.activeChallenge()!;
    first.store.dispatch({ type: "SUBMIT", objectiveId: "forest-quiz", answer: sampleAnswer(ch, "forest-quiz", false, first.store.state.runId)! });
    const second = makeStore();
    second.store.restore(JSON.parse(JSON.stringify(first.store.state)), first.now());
    expect(second.store.state.objectiveResults["forest-quiz"]).toMatchObject({ status: "locked", scoreUnits: 0 });
    const right = sampleAnswer(ch, "forest-quiz", true, second.store.state.runId)!;
    expect(second.store.dispatch({ type: "SUBMIT", objectiveId: "forest-quiz", answer: right })).toBe(false);
    expect(second.store.scoreUnits()).toBe(0);
  });
});

describe("automatic saving", () => {
  it("saves on every change, removes the snapshot in the intro and at the results", () => {
    const { store, now } = makeStore();
    const storage = memoryStorage();
    const snaps = createSnapshotStore(storage);
    const stop = startPersistence(store, snaps, now);
    try {
      store.dispatch({ type: "START" });
      expect(snaps.load()?.state.phase).toBe("room-exploration");
      store.dispatch({ type: "OPEN_COMPUTER", computerId: "forest-1" });
      expect(snaps.load()?.state.phase).toBe("challenge-active");
      store.reset(); // "New game" / "Play again"
      expect(storage.data.has(SNAPSHOT_KEY)).toBe(false);
    } finally {
      stop();
    }
  });

  it("a failing storage never breaks the game", () => {
    const { store, now } = makeStore();
    const snaps = createSnapshotStore({
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    });
    const stop = startPersistence(store, snaps, now);
    try {
      expect(store.dispatch({ type: "START" })).toBe(true);
      expect(store.dispatch({ type: "OPEN_COMPUTER", computerId: "forest-1" })).toBe(true);
    } finally {
      stop();
    }
  });
});

describe("a page that has not offered the stored run yet", () => {
  it("never deletes it from timers or page events", async () => {
    const first = withOpenQuiz();
    const storage = memoryStorage();
    const snaps = createSnapshotStore(storage);
    snaps.save(first.store.state, first.now());
    const reloaded = makeStore(); // fresh page in the intro, dialog still open
    const stop = startPersistence(reloaded.store, snaps, reloaded.now);
    try {
      await new Promise((r) => setTimeout(r, 2_300)); // one heartbeat
      expect(snaps.load()?.state.runId).toBe(first.store.state.runId);
    } finally {
      stop();
    }
  });
});

describe("event check", () => {
  it("a run can only be continued in the event it started in", () => {
    const { store } = withOpenQuiz(); // eventId "ev"
    const snapshot = { state: store.state, savedAt: 1 };
    expect(canContinue(snapshot, "ev")).toBe(true);
    expect(canContinue(snapshot, "new-event")).toBe(false);
    expect(canContinue(snapshot, "local")).toBe(false);
  });
});
