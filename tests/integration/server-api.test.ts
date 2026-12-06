import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildResultPayload, sampleAnswer, type ObjectiveAnswer, type RunResultPayload } from "../../packages/shared/src";
import { createRunStore } from "../../apps/web/src/game/run";
import { createApp } from "../../apps/server/src/app";
import { openDb } from "../../apps/server/src/database/db";

/** A finished run: every objective right, except the raw answers given in `answers`. */
const finishedRun = (
  eventId: string,
  runId: string,
  nickname: string,
  answers: Record<string, ObjectiveAnswer> = {},
): RunResultPayload => {
  let now = 1_000_000;
  const store = createRunStore({ clock: { now: () => now }, random: () => 0.5, newId: () => runId, eventId });
  store.dispatch({ type: "START" });
  for (const room of [1, 2, 3]) {
    for (const q of [0, 1, 2]) {
      store.dispatch({ type: "OPEN_COMPUTER", computerId: store.computerFor(room, q)!.id });
      while (store.state.phase === "challenge-active") {
        now += 1000;
        const ch = store.activeChallenge()!;
        for (const o of ch.objectives)
          store.dispatch({ type: "SUBMIT", objectiveId: o.id, answer: answers[o.id] ?? sampleAnswer(ch, o.id, true, runId)! });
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

  it("scores partial answers itself: call stack 2/4 and merge 2/3 give 100 - 5 - 4.3 = 90.6", async () => {
    const { eventId } = await (await fetch(`${base}/api/config`)).json();
    const run = finishedRun(eventId, "run-p", "Partial", {
      "forest-call-stack": { kind: "frames", frames: ["main", "check", "load", "validate"] },
      "pond-merge": { kind: "sides", sides: ["yours", "yours", "yours"] },
    });
    expect((await post(run)).status).toBe(200);
    const [entry] = await (await fetch(`${base}/api/leaderboard`)).json();
    expect(entry).toMatchObject({ nickname: "Partial", score: 90.666, ending: "hero" });
  });

  it("rejects faked results and keeps them off the leaderboard", async () => {
    const { eventId } = await (await fetch(`${base}/api/config`)).json();
    const honest = finishedRun(eventId, "run-f", "Faker");
    const fake = (objectiveId: string, answer: unknown): RunResultPayload => ({
      ...honest,
      objectives: { ...honest.objectives, [objectiveId]: { status: "answered", answer: answer as ObjectiveAnswer } },
    });

    // Claimed correctness instead of a raw answer: not even a valid body.
    expect((await post(fake("forest-call-stack", { kind: "placeholder", correct: true }))).status).toBe(400);
    // Well-formed but impossible answers: the shared evaluators reject them.
    expect((await post(fake("forest-call-stack", { kind: "frames", frames: ["main", "main", "main", "main"] }))).status).toBe(422);
    expect((await post(fake("pond-merge", { kind: "sides", sides: ["yours"] }))).status).toBe(422);
    expect((await post(fake("cave-quiz", { kind: "choice", choice: 9 }))).status).toBe(422);
    // Claimed points and ending are ignored: the score is recomputed from the answers.
    const wrongQuiz = fake("cave-quiz", { kind: "choice", choice: 0 });
    expect((await post({ ...wrongQuiz, score: 100, ending: "hero" })).status).toBe(200);

    const lb = await (await fetch(`${base}/api/leaderboard`)).json();
    expect(lb).toHaveLength(1);
    expect(lb[0]).toMatchObject({ nickname: "Faker", score: 95 });
  });

  it("answers unknown API routes with JSON 404", async () => {
    const res = await fetch(`${base}/api/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not found" });
  });
});
