import { Router } from "express";
import type { Db } from "../database/db";
import { allResults, leaderboard, publicConfig, submitRun } from "../services/runs";

export function apiRouter(db: Db): Router {
  const r = Router();

  r.get("/config", (_req, res) => {
    res.json(publicConfig(db));
  });

  r.post("/score", (req, res) => {
    const out = submitRun(db, req.body);
    res.status(out.status).json(out.body);
  });

  r.get("/leaderboard", (req, res) => {
    const n = Number.parseInt(String(req.query["limit"] ?? "10"), 10);
    res.json(leaderboard(db, Math.min(100, Math.max(1, Number.isFinite(n) ? n : 10))));
  });

  // Admin screen (read-only, public data only: nickname, ending, score, time).
  r.get("/results", (_req, res) => {
    res.json(allResults(db));
  });

  // Unknown API routes answer with JSON, never with the game's HTML.
  r.use((_req, res) => {
    res.status(404).json({ error: "not found" });
  });

  return r;
}
