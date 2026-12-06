import express, { type ErrorRequestHandler, type Express } from "express";
import type { Db } from "./database/db";
import { apiRouter } from "./routes/api";

export function createApp(db: Db): Express {
  const app = express();
  app.disable("x-powered-by");

  // Lets a client on another origin (VITE_API_URL) call the API; no cookies are used here.
  app.use("/api", (req, res, next) => {
    res.set({
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    if (req.method === "OPTIONS") return void res.sendStatus(204);
    next();
  });

  app.use("/api", express.json({ limit: "256kb" }));
  app.use("/api", apiRouter(db));
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  const onError: ErrorRequestHandler = (err: { status?: number; type?: string }, _req, res, _next) => {
    if (err.type === "entity.too.large") return void res.status(413).json({ error: "payload too large" });
    if (err.type === "entity.parse.failed") return void res.status(400).json({ error: "invalid JSON" });
    console.error(err);
    res.status(500).json({ error: "internal error" });
  };
  app.use(onError);

  return app;
}
