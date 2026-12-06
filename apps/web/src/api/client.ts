import type { BoothSnapshot, EventConfig, LeaderboardEntry, RunResultPayload, ScoreResponse } from "./types";

/** status 0 = network failure (offline, DNS, CORS, timeout). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** 4xx (except 408 / 429) will never succeed on retry; 409 means a conflicting payload for this runId. */
export function isPermanent(e: unknown): boolean {
  return e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429;
}

export interface ApiClient {
  postScore(payload: RunResultPayload): Promise<ScoreResponse>;
  getLeaderboard(limit?: number): Promise<LeaderboardEntry[]>;
  getBooth(): Promise<BoothSnapshot>;
  getConfig(): Promise<EventConfig>;
}

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

const ENDINGS = new Set(["hero", "survivor", "system-failure"]);
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

export function isEntry(x: unknown): x is LeaderboardEntry {
  return (
    isObj(x) &&
    typeof x["nickname"] === "string" &&
    isNum(x["score"]) &&
    isNum(x["timeMs"]) &&
    typeof x["ending"] === "string" &&
    ENDINGS.has(x["ending"]) &&
    typeof x["createdAt"] === "string"
  );
}

function entries(x: unknown): LeaderboardEntry[] {
  if (!Array.isArray(x) || !x.every(isEntry)) throw new ApiError(502, "Bad leaderboard response");
  return x;
}

export function apiBase(env: { VITE_API_URL?: string } = import.meta.env): string {
  return (env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");
}

export function createApiClient(base: string, fetchFn: FetchFn = (i, o) => fetch(i, o), timeoutMs = 8000): ApiClient {
  const call = async (path: string, init?: RequestInit): Promise<unknown> => {
    const ctl = typeof AbortController === "undefined" ? null : new AbortController();
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    let res: Response;
    try {
      res = await fetchFn(base + path, { ...init, ...(ctl ? { signal: ctl.signal } : {}) });
    } catch (e) {
      throw new ApiError(0, e instanceof Error ? e.message : "Network error");
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) throw new ApiError(res.status, `HTTP ${res.status} for ${path}`);
    try {
      return await res.json();
    } catch {
      throw new ApiError(502, `Invalid JSON from ${path}`);
    }
  };
  return {
    async postScore(payload) {
      const r = await call("/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!isObj(r) || typeof r["runId"] !== "string" || !isNum(r["rank"])) throw new ApiError(502, "Bad score response");
      return { runId: r["runId"], rank: r["rank"] };
    },
    async getLeaderboard(limit = 10) {
      return entries(await call(`/api/leaderboard?limit=${Math.max(1, Math.floor(limit))}`));
    },
    async getBooth() {
      const r = await call("/api/booth");
      if (!isObj(r) || !isNum(r["completedRuns"]) || !isNum(r["rescues"])) throw new ApiError(502, "Bad booth response");
      return { leaderboard: entries(r["leaderboard"]), completedRuns: r["completedRuns"], rescues: r["rescues"] };
    },
    async getConfig() {
      const r = await call("/api/config");
      if (!isObj(r) || typeof r["eventId"] !== "string") throw new ApiError(502, "Bad config response");
      return { eventId: r["eventId"], eventName: String(r["eventName"] ?? "") };
    },
  };
}

export const api: ApiClient = createApiClient(apiBase());
