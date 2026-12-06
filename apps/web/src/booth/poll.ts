import type { LeaderboardEntry } from "../api/types";

/** Booth polling rules (docs/brief.md §12): next poll only after the last finished, back off on errors. */
export const POLL_MS = 2500;
export const BACKOFF_MS: readonly number[] = [5000, 10_000, 20_000, 30_000];
export const HIGHLIGHT_MS = 3000;

/** Delay before the next poll after `failures` consecutive errors (0 = healthy). */
export function nextDelay(failures: number): number {
  if (failures <= 0) return POLL_MS;
  return BACKOFF_MS[Math.min(failures, BACKOFF_MS.length) - 1]!;
}

/** Entries carry no id, so a row is identified by all of its fields. */
export function entryKey(e: LeaderboardEntry): string {
  return [e.nickname, e.score, e.timeMs, e.ending, e.createdAt].join("\u0000");
}

/** Rows in `next` that were not in `prev`. The first load (prev null) highlights nothing. */
export function newKeys(prev: readonly LeaderboardEntry[] | null, next: readonly LeaderboardEntry[]): string[] {
  if (prev === null) return [];
  const seen = new Set(prev.map(entryKey));
  return next.map(entryKey).filter((k) => !seen.has(k));
}

/** Adds new keys with an expiry and drops expired ones. Returns a new map. */
export function updateFresh(fresh: ReadonlyMap<string, number>, added: readonly string[], now: number, ms = HIGHLIGHT_MS): Map<string, number> {
  const out = new Map<string, number>();
  for (const [k, until] of fresh) if (until > now) out.set(k, until);
  for (const k of added) out.set(k, now + ms);
  return out;
}

export type BoothStatus = { kind: "connecting" } | { kind: "live"; at: number } | { kind: "stale"; at: number } | { kind: "offline" };

/** Status after a poll: live on success, stale (last list kept) on error, offline if nothing ever loaded. */
export function statusAfter(ok: boolean, now: number, lastOk: number | null): BoothStatus {
  if (ok) return { kind: "live", at: now };
  return lastOk === null ? { kind: "offline" } : { kind: "stale", at: lastOk };
}

export interface Poller {
  start(): void;
  stop(): void;
  readonly running: boolean;
}

export interface PollerEnv<T> {
  fetch: () => Promise<T>;
  onResult: (ok: boolean, data: T | null) => void;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (h: unknown) => void;
}

/** Polls, waiting for each request to finish before scheduling the next one. */
export function createPoller<T>(env: PollerEnv<T>): Poller {
  let running = false;
  let failures = 0;
  let timer: unknown = null;
  let gen = 0;
  const tick = async (my: number): Promise<void> => {
    let ok = false;
    let data: T | null = null;
    try {
      data = await env.fetch();
      ok = true;
    } catch {
      ok = false;
    }
    if (!running || my !== gen) return;
    failures = ok ? 0 : failures + 1;
    env.onResult(ok, data);
    timer = env.setTimer(() => void tick(my), nextDelay(failures));
  };
  return {
    start() {
      if (running) return;
      running = true;
      failures = 0;
      void tick(++gen);
    },
    stop() {
      running = false;
      gen++;
      if (timer !== null) env.clearTimer(timer);
      timer = null;
    },
    get running() {
      return running;
    },
  };
}
