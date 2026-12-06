import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildResultPayload, type RunResultPayload } from "../../packages/shared/src";
import { createRunStore } from "../../apps/web/src/game/run";
import { createApp } from "../../apps/server/src/app";
import { openDb } from "../../apps/server/src/database/db";

const finishedRun = (eventId: string, runId: string, nickname: string): RunResultPayload => {
  let now = 1_000_000;
  const store = createRunStore({ clock: { now: () => now }, random: () => 0.5, newId: () => runId, eventId });
  store.dispatch({ type: "START" });
  for (const room of [1, 2, 3]) {
    for (const q of [0, 1, 2]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(room, q)!.id });
      while (store.state.phase === "challenge-active") {
        now += 1000;
        for (const o of store.activeChallenge()!.objectives)
          store.dispatch({ type: "SUBMIT", objectiveId: o.id, answer: { kind: "placeholder", correct: true } });
        store.dispatch({ type: "CLOSE_FEEDBACK" });
      }
    }
    if (room < 3) store.dispatch({ type: "EXIT_ROOM" });
  }
  store.dispatch({ type: "REBOOT" });
  store.dispatch({ type: "SET_NICKNAME", nickname });
  return buildResultPayload(store.state)!;
};

describe("server API", () => {
  let server: Server;
  let base: string;
  const post = (body: unknown) =>
    fetch(`${base}/api/score`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  beforeEach(async () => {
    server = createApp(openDb(":memory:")).listen(0);
    await new Promise((r) => server.once("listening", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(() => new Promise((r) => server.close(r)));

  it("stores a run once, ranks it and shows it on leaderboard and results", async () => {
    const { eventId } = await (await fetch(`${base}/api/config`)).json();
    const run = finishedRun(eventId, "run-1", "Ana");

    const first = await post(run);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ runId: "run-1", rank: 1, nickname: "Ana" });
    expect((await post(run)).status).toBe(200); // exact retry
    expect((await post({ ...run, nickname: "Other" })).status).toBe(409);
    expect((await post({ ...run, runId: "run-2", eventId: "old" })).status).toBe(422);
    expect((await post({ nope: true })).status).toBe(400);

    const lb = await (await fetch(`${base}/api/leaderboard`)).json();
    expect(lb).toHaveLength(1);
    expect(lb[0]).toMatchObject({ nickname: "Ana", ending: "hero" });
    const results = await (await fetch(`${base}/api/results`)).json();
    expect(results).toMatchObject({ completedRuns: 1, rescues: 1, runs: [{ nickname: "Ana", ending: "hero" }] });
    expect(results.runs[0]).not.toHaveProperty("runId");

    // A taken nickname (any case) gets a number.
    const dup = await post(finishedRun(eventId, "run-3", "ana"));
    expect((await dup.json()).nickname).toBe("ana 2");
  });

  it("answers unknown API routes with JSON 404", async () => {
    const res = await fetch(`${base}/api/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not found" });
  });
});
