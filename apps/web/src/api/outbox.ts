import { isPermanent } from "./client";
import type { RunResultPayload, ScoreResponse } from "./types";

/**
 * Finished runs waiting for POST /api/score. Persisted before the first send,
 * keyed by runId (never queued twice), removed only when the server accepted
 * the run or rejected it permanently. The server dedupes by runId as well.
 */
export const OUTBOX_KEY = "bb_pending";

export interface OutboxStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface Pending {
  payload: RunResultPayload;
  tries: number;
  nextAt: number;
}

export type FlushOutcome =
  | { runId: string; status: "sent"; response: ScoreResponse }
  | { runId: string; status: "dropped"; error: unknown }
  | { runId: string; status: "retry"; error: unknown };

export interface OutboxEnv {
  storage: OutboxStorage | null;
  send: (payload: RunResultPayload) => Promise<ScoreResponse>;
  now: () => number;
}

export interface Outbox {
  pending(): RunResultPayload[];
  /** Persists the run (no-op if this runId is already queued). */
  enqueue(payload: RunResultPayload): void;
  /** Sends every due run once, one at a time. `force` ignores backoff (app start, back online). */
  flush(force?: boolean): Promise<FlushOutcome[]>;
  /** Epoch ms of the next scheduled retry, or null when empty. */
  nextRetryAt(): number | null;
}

export const RETRY_BASE_MS = 2000;
export const RETRY_MAX_MS = 60_000;

export function backoffMs(tries: number): number {
  return Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, tries - 1));
}

const isPending = (x: unknown): x is Pending => {
  if (typeof x !== "object" || x === null) return false;
  const p = x as Record<string, unknown>;
  const payload = p["payload"] as Record<string, unknown> | null;
  return typeof payload === "object" && payload !== null && typeof payload["runId"] === "string" && typeof p["tries"] === "number" && typeof p["nextAt"] === "number";
};

export function createOutbox(env: OutboxEnv): Outbox {
  let memory: Pending[] | null = null;
  let inFlight: Promise<FlushOutcome[]> | null = null;

  const load = (): Pending[] => {
    try {
      const v: unknown = JSON.parse(env.storage?.getItem(OUTBOX_KEY) ?? "null");
      if (Array.isArray(v)) return v.filter(isPending);
    } catch {
      /* unreadable: fall back to memory */
    }
    return memory ?? [];
  };
  const save = (list: Pending[]): void => {
    memory = list;
    try {
      env.storage?.setItem(OUTBOX_KEY, JSON.stringify(list));
    } catch {
      /* storage full or blocked: keep the in-memory copy */
    }
  };

  const run = async (force: boolean): Promise<FlushOutcome[]> => {
    const out: FlushOutcome[] = [];
    for (const item of load()) {
      if (!force && item.nextAt > env.now()) continue;
      const runId = item.payload.runId;
      try {
        const response = await env.send(item.payload);
        save(load().filter((p) => p.payload.runId !== runId));
        out.push({ runId, status: "sent", response });
      } catch (error) {
        if (isPermanent(error)) {
          save(load().filter((p) => p.payload.runId !== runId));
          out.push({ runId, status: "dropped", error });
        } else {
          const tries = item.tries + 1;
          save(load().map((p) => (p.payload.runId === runId ? { ...p, tries, nextAt: env.now() + backoffMs(tries) } : p)));
          out.push({ runId, status: "retry", error });
        }
      }
    }
    return out;
  };

  return {
    pending: () => load().map((p) => p.payload),
    enqueue(payload) {
      const list = load();
      if (list.some((p) => p.payload.runId === payload.runId)) return;
      save([...list, { payload, tries: 0, nextAt: 0 }]);
    },
    flush(force = false) {
      if (inFlight) return inFlight;
      inFlight = run(force).finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
    nextRetryAt() {
      const list = load();
      return list.length ? Math.min(...list.map((p) => p.nextAt)) : null;
    },
  };
}
