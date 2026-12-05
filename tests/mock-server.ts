/**
 * In-memory mock of the leaderboard API, so the frontend can be tested without the real server.
 * Same rules the server should follow (docs/brief.md §11): the client never claims a score,
 * the run is validated and recomputed with shared; exact retry → same result, conflicting
 * payload for a known runId → 409. Response shapes: apps/web/src/api/types.ts (proposed).
 *
 *   npm run mock            (MOCK_PORT, default 8787, localhost only)
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import { compareRuns, parseResultPayload, recomputeResult, UNITS_PER_POINT, type Ending } from "@jetescape/shared";

interface StoredRun {
  runId: string;
  body: string;
  nickname: string;
  scoreUnits: number;
  timeMs: number;
  ending: Ending;
  submittedAt: number;
}

const MAX_BODY = 256 * 1024;

export function createMockServer(now: () => number = () => Date.now()): Server {
  const runs = new Map<string, StoredRun>();

  const sorted = (): StoredRun[] =>
    [...runs.values()].sort((a, b) =>
      compareRuns(
        { id: a.runId, scoreUnits: a.scoreUnits, timeMs: a.timeMs, submittedAt: a.submittedAt },
        { id: b.runId, scoreUnits: b.scoreUnits, timeMs: b.timeMs, submittedAt: b.submittedAt },
      ),
    );
  const entry = (r: StoredRun) => ({
    nickname: r.nickname,
    score: r.scoreUnits / UNITS_PER_POINT,
    timeMs: r.timeMs,
    ending: r.ending,
    createdAt: new Date(r.submittedAt).toISOString(),
  });
  const rankOf = (runId: string): number => sorted().findIndex((r) => r.runId === runId) + 1;

  const send = (res: ServerResponse, status: number, body: unknown): void => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    res.end(JSON.stringify(body));
  };

  const readBody = (req: IncomingMessage): Promise<string | null> =>
    new Promise((resolve) => {
      let size = 0;
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => {
        size += c.length;
        if (size > MAX_BODY) {
          resolve(null);
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", () => resolve(null));
    });

  const postScore = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const text = await readBody(req);
    if (text === null) return send(res, 413, { error: "payload too large" });
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return send(res, 400, { error: "invalid JSON" });
    }
    const parsed = parseResultPayload(raw);
    if (!parsed.ok) return send(res, 400, { error: parsed.message });
    const p = parsed.payload;
    const body = JSON.stringify(p);
    const known = runs.get(p.runId);
    if (known) {
      if (known.body !== body) return send(res, 409, { error: "conflicting payload for this runId" });
      return send(res, 200, { runId: p.runId, rank: rankOf(p.runId) });
    }
    const result = recomputeResult(p);
    if (!result.ok) return send(res, 422, { error: "invalid run", details: result.errors });
    runs.set(p.runId, {
      runId: p.runId,
      body,
      nickname: p.nickname,
      scoreUnits: result.scoreUnits,
      timeMs: result.timeMs,
      ending: result.ending,
      submittedAt: now(),
    });
    console.log(`[mock] run ${p.runId.slice(0, 8)} ${p.nickname} ${result.scoreUnits / UNITS_PER_POINT} ${result.ending}`);
    send(res, 200, { runId: p.runId, rank: rankOf(p.runId) });
  };

  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "OPTIONS") return send(res, 204, null);
    if (req.method === "POST" && url.pathname === "/api/score") return void postScore(req, res);
    if (req.method === "GET" && url.pathname === "/api/leaderboard") {
      const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "10", 10) || 10));
      return send(res, 200, sorted().slice(0, limit).map(entry));
    }
    if (req.method === "GET" && url.pathname === "/api/booth") {
      const all = sorted();
      return send(res, 200, {
        leaderboard: all.slice(0, 10).map(entry),
        completedRuns: all.length,
        rescues: all.filter((r) => r.ending === "hero").length,
      });
    }
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true });
    send(res, 404, { error: "not found" });
  });
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env["MOCK_PORT"] ?? 8787);
  createMockServer().listen(port, "127.0.0.1", () => console.log(`[mock] API on http://127.0.0.1:${port}`));
}
