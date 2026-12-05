import { describe, expect, it, vi } from "vitest";
import { ApiError, apiBase, createApiClient, isPermanent } from "../../../apps/web/src/api/client";
import { OUTBOX_KEY, backoffMs, createOutbox, type OutboxStorage } from "../../../apps/web/src/api/outbox";
import type { RunResultPayload, ScoreResponse } from "../../../apps/web/src/api/types";

const memory = (): OutboxStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const payload = (runId: string) => ({ runId, nickname: "kodee" }) as unknown as RunResultPayload;

const setup = (send: (p: RunResultPayload) => Promise<ScoreResponse>) => {
  let now = 1_000_000;
  const storage = memory();
  const box = createOutbox({ storage, send, now: () => now });
  return { box, storage, advance: (ms: number) => (now += ms) };
};

describe("outbox", () => {
  it("persists the run before sending and removes it after success", async () => {
    const send = vi.fn(async (p: RunResultPayload) => ({ runId: p.runId, rank: 3 }));
    const { box, storage } = setup(send);
    box.enqueue(payload("a"));
    expect(JSON.parse(storage.data.get(OUTBOX_KEY)!)).toHaveLength(1);
    const out = await box.flush();
    expect(out).toEqual([{ runId: "a", status: "sent", response: { runId: "a", rank: 3 } }]);
    expect(box.pending()).toEqual([]);
  });

  it("never queues the same runId twice", async () => {
    const send = vi.fn(async (p: RunResultPayload) => ({ runId: p.runId, rank: 1 }));
    const { box } = setup(send);
    box.enqueue(payload("a"));
    box.enqueue(payload("a"));
    expect(box.pending()).toHaveLength(1);
    await box.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("concurrent flushes send each run once", async () => {
    let release!: () => void;
    const send = vi.fn(
      (p: RunResultPayload) => new Promise<ScoreResponse>((res) => (release = () => res({ runId: p.runId, rank: 1 }))),
    );
    const { box } = setup(send);
    box.enqueue(payload("a"));
    const f1 = box.flush(true);
    const f2 = box.flush(true);
    release();
    await Promise.all([f1, f2]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("keeps the run on a network error and retries after backoff", async () => {
    let fail = true;
    const send = vi.fn(async (p: RunResultPayload) => {
      if (fail) throw new ApiError(0, "offline");
      return { runId: p.runId, rank: 2 };
    });
    const { box, advance } = setup(send);
    box.enqueue(payload("a"));
    expect((await box.flush())[0]?.status).toBe("retry");
    expect(box.pending()).toHaveLength(1);
    expect(await box.flush()).toEqual([]); // still backing off
    fail = false;
    advance(backoffMs(1));
    expect((await box.flush())[0]?.status).toBe("sent");
    expect(send).toHaveBeenCalledTimes(2);
    expect(box.pending()).toEqual([]);
  });

  it("force ignores backoff (app start / back online)", async () => {
    const send = vi.fn(async () => {
      throw new ApiError(503, "down");
    });
    const { box } = setup(send);
    box.enqueue(payload("a"));
    await box.flush();
    await box.flush(true);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("drops the run on a permanent error (400, 409) but not on 5xx, 408 or 429", async () => {
    expect([400, 409, 422].map((s) => isPermanent(new ApiError(s, "")))).toEqual([true, true, true]);
    expect([0, 408, 429, 500, 503].map((s) => isPermanent(new ApiError(s, "")))).toEqual([false, false, false, false, false]);
    const { box } = setup(async () => {
      throw new ApiError(409, "conflict");
    });
    box.enqueue(payload("a"));
    expect((await box.flush())[0]?.status).toBe("dropped");
    expect(box.pending()).toEqual([]);
  });

  it("survives a reload: a new outbox on the same storage still holds the run", async () => {
    const { box, storage } = setup(async () => {
      throw new ApiError(0, "offline");
    });
    box.enqueue(payload("a"));
    await box.flush();
    const send = vi.fn(async (p: RunResultPayload) => ({ runId: p.runId, rank: 1 }));
    const again = createOutbox({ storage, send, now: () => 2_000_000 });
    expect(again.pending().map((p) => p.runId)).toEqual(["a"]);
    await again.flush(true);
    expect(send).toHaveBeenCalledOnce();
  });

  it("backoff doubles up to 60 s", () => {
    expect([1, 2, 3, 10].map(backoffMs)).toEqual([2000, 4000, 8000, 60_000]);
  });
});

describe("api client", () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it("uses VITE_API_URL without a trailing slash", () => {
    expect(apiBase({ VITE_API_URL: "https://x.test/" })).toBe("https://x.test");
    expect(apiBase({})).toBe("");
  });

  it("posts the payload to /api/score and validates the reply", async () => {
    const fetchFn = vi.fn(async () => ok({ runId: "a", rank: 4 }));
    const c = createApiClient("https://x.test", fetchFn);
    expect(await c.postScore(payload("a"))).toEqual({ runId: "a", rank: 4 });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.test/api/score");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string).runId).toBe("a");
  });

  it("maps HTTP and network failures to ApiError", async () => {
    await expect(createApiClient("", async () => new Response("", { status: 409 })).postScore(payload("a"))).rejects.toMatchObject({ status: 409 });
    await expect(
      createApiClient("", async () => {
        throw new TypeError("Failed to fetch");
      }).getLeaderboard(),
    ).rejects.toMatchObject({ status: 0 });
  });

  it("rejects malformed leaderboard rows", async () => {
    const good = { nickname: "a", score: 90, timeMs: 1, ending: "hero", createdAt: "2026-12-06T10:00:00Z" };
    expect(await createApiClient("", async () => ok([good])).getLeaderboard(5)).toEqual([good]);
    await expect(createApiClient("", async () => ok([{ ...good, ending: "win" }])).getLeaderboard()).rejects.toMatchObject({ status: 502 });
  });
});
