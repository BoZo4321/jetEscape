import { describe, expect, it, vi } from "vitest";
import type { LeaderboardEntry } from "../../../apps/web/src/api/types";
import { POLL_MS, createPoller, entryKey, newKeys, nextDelay, statusAfter, updateFresh } from "../../../apps/web/src/booth/poll";

const e = (nickname: string, score = 90, timeMs = 300_000): LeaderboardEntry => ({
  nickname,
  score,
  timeMs,
  ending: "hero",
  createdAt: `2026-12-06T10:00:${nickname.length}0Z`,
});

describe("booth new-entry highlight", () => {
  it("the first load highlights nothing", () => {
    expect(newKeys(null, [e("a"), e("b")])).toEqual([]);
  });

  it("only rows that were not there before are new, even if others moved", () => {
    const prev = [e("a"), e("b")];
    const next = [e("c", 99), e("a"), e("b")];
    expect(newKeys(prev, next)).toEqual([entryKey(e("c", 99))]);
  });

  it("a same nickname with a different result is a new row", () => {
    expect(newKeys([e("a", 90)], [e("a", 95), e("a", 90)])).toHaveLength(1);
  });

  it("highlights last 3 s", () => {
    let fresh = updateFresh(new Map(), ["x"], 1000);
    expect(fresh.get("x")).toBe(4000);
    fresh = updateFresh(fresh, [], 3999);
    expect(fresh.has("x")).toBe(true);
    fresh = updateFresh(fresh, [], 4000);
    expect(fresh.has("x")).toBe(false);
  });
});

describe("booth polling", () => {
  it("waits 2.5 s when healthy and backs off 5 → 10 → 20 → 30 s on errors", () => {
    expect([0, 1, 2, 3, 4, 9].map(nextDelay)).toEqual([POLL_MS, 5000, 10_000, 20_000, 30_000, 30_000]);
  });

  it("is live after success, stale with the last list after an error, offline if nothing loaded", () => {
    expect(statusAfter(true, 50, null)).toEqual({ kind: "live", at: 50 });
    expect(statusAfter(false, 90, 50)).toEqual({ kind: "stale", at: 50 });
    expect(statusAfter(false, 90, null)).toEqual({ kind: "offline" });
  });

  it("schedules the next poll only after the request finished, resets backoff on success, stops cleanly", async () => {
    const timers: [() => void, number][] = [];
    const results: boolean[] = [];
    let fail = true;
    const fetch = vi.fn(async () => {
      if (fail) throw new Error("down");
      return 1;
    });
    const p = createPoller({
      fetch,
      onResult: (ok) => results.push(ok),
      setTimer: (fn, ms) => timers.push([fn, ms]),
      clearTimer: () => {},
    });
    const flush = () => new Promise((r) => setTimeout(r, 0));
    p.start();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(timers).toHaveLength(0); // nothing scheduled while the request is in flight
    await flush();
    expect(timers.at(-1)![1]).toBe(5000);
    timers.at(-1)![0]();
    await flush();
    expect(timers.at(-1)![1]).toBe(10_000);
    fail = false;
    timers.at(-1)![0]();
    await flush();
    expect(timers.at(-1)![1]).toBe(POLL_MS);
    expect(results).toEqual([false, false, true]);
    p.stop();
    timers.at(-1)![0]();
    await flush();
    expect(results).toHaveLength(3);
    expect(p.running).toBe(false);
  });
});
