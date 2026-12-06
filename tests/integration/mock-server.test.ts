import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildResultPayload, sampleAnswer, type RunResultPayload } from "../../packages/shared/src";
import { createApiClient, type ApiClient } from "../../apps/web/src/api/client";
import { createRunStore, type RunStore } from "../../apps/web/src/game/run";
import { createMockServer } from "../mock-server";

let n = 0;
const finishedRun = (nickname: string, correct: (room: number, q: number) => boolean, ms = 1000): RunResultPayload => {
  let now = 1_000_000;
  const store: RunStore = createRunStore({ clock: { now: () => now }, random: () => 0.5, newId: () => `run-${++n}`, eventId: "mock" });
  store.dispatch({ type: "START" });
  for (const room of [1, 2, 3]) {
    for (const q of [0, 1, 2]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(room, q)!.id });
      while (store.state.phase === "challenge-active") {
        now += ms;
        const ch = store.activeChallenge()!;
        for (const o of ch.objectives)
          store.dispatch({ type: "SUBMIT", objectiveId: o.id, answer: sampleAnswer(ch, o.id, correct(room, q), store.state.runId)! });
        store.dispatch({ type: "CLOSE_FEEDBACK" });
      }
    }
    if (room < 3) store.dispatch({ type: "EXIT_ROOM" });
  }
  store.dispatch({ type: "REBOOT" });
  store.dispatch({ type: "SET_NICKNAME", nickname });
  return buildResultPayload(store.state)!;
};

describe("mock API server", () => {
  let server: ReturnType<typeof createMockServer>;
  let api: ApiClient;
  let base: string;

  beforeEach(async () => {
    server = createMockServer();
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    api = createApiClient(base);
  });
  afterEach(() => new Promise<void>((r) => server.close(() => r())));

  it("recomputes the score, ranks runs (score desc, time asc) and fills the results counters", async () => {
    const slow = finishedRun("slow", () => true, 2000);
    const fast = finishedRun("fast", () => true, 1000);
    const weak = finishedRun("weak", (room) => room === 1);
    expect(await api.postScore(slow)).toEqual({ runId: slow.runId, rank: 1 });
    expect(await api.postScore(fast)).toEqual({ runId: fast.runId, rank: 1 });
    expect((await api.postScore(weak)).rank).toBe(3);
    const lb = await api.getLeaderboard(10);
    expect(lb.map((e) => [e.nickname, e.score, e.ending])).toEqual([
      ["fast", 100, "hero"],
      ["slow", 100, "hero"],
      ["weak", 27, "system-failure"],
    ]);
    expect((await api.getLeaderboard(1)).length).toBe(1);
    const results = await (await fetch(`${base}/api/results`)).json();
    expect(results.completedRuns).toBe(3);
    expect(results.rescues).toBe(2);
  });

  it("an exact retry returns the same result and is stored once", async () => {
    const p = finishedRun("again", () => true);
    const first = await api.postScore(p);
    expect(await api.postScore(p)).toEqual(first);
    expect((await (await fetch(`${base}/api/results`)).json()).completedRuns).toBe(1);
  });

  it("a conflicting payload for a known runId gets 409, invalid input 400 / 422", async () => {
    const p = finishedRun("orig", () => true);
    await api.postScore(p);
    await expect(api.postScore({ ...p, nickname: "changed" })).rejects.toMatchObject({ status: 409 });
    await expect(api.postScore({ ...p, runId: "x", payloadVersion: 99 } as unknown as RunResultPayload)).rejects.toMatchObject({ status: 400 });
    await expect(api.postScore({ ...p, runId: "y", timeMs: p.timeMs + 1 })).rejects.toMatchObject({ status: 422 });
    const res = await fetch(`${base}/api/score`, { method: "POST", body: "{nope" });
    expect(res.status).toBe(400);
  });
});
