import { join } from "node:path";
import express, { type ErrorRequestHandler, type Express } from "express";
import type { Db } from "./database/db";
import { apiRouter } from "./routes/api";

export interface AppOptions {
  /** Vite build of apps/web (index.html, admin.html, assets/). Omitted: API only (dev uses the Vite dev server). */
  webDist?: string | undefined;
}

export function createApp(db: Db, options: AppOptions = {}): Express {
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

  // One origin: the game at /, the booth screen at /admin, the players' leaderboard at /leaderboard,
  // the API at /api/* (handled above, so
  // unknown API routes stay JSON 404s and never fall through to HTML).
  const dist = options.webDist;
  if (dist) {
    app.get("/admin", (_req, res) => res.sendFile(join(dist, "admin.html")));
    app.get("/leaderboard", (_req, res) => res.sendFile(join(dist, "leaderboard.html")));
    app.use(
      express.static(dist, {
        index: "index.html",
        // Vite-hashed bundles (main-AbC123xy.js) never change: cache them for long. Everything else
        // (index.html, sw.js, images) is revalidated, so a new build reaches phones.
        setHeaders: (res, path) => {
          if (/-[\w-]{8}\.(js|css)$/.test(path)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        },
      }),
    );
  }

  const onError: ErrorRequestHandler = (err: { status?: number; type?: string }, _req, res, _next) => {
    if (err.type === "entity.too.large") return void res.status(413).json({ error: "payload too large" });
    if (err.type === "entity.parse.failed") return void res.status(400).json({ error: "invalid JSON" });
    console.error(err);
    res.status(500).json({ error: "internal error" });
  };
  app.use(onError);

  return app;
}
