import { mkdtempSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../apps/server/src/app";
import { openDb } from "../../apps/server/src/database/db";

describe("server single origin", () => {
  let server: Server;
  let base: string;

  beforeAll(async () => {
    const dist = mkdtempSync(join(tmpdir(), "jetescape-dist-"));
    writeFileSync(join(dist, "index.html"), "<p>game</p>");
    writeFileSync(join(dist, "admin.html"), "<p>admin</p>");
    writeFileSync(join(dist, "leaderboard.html"), "<p>leaderboard</p>");
    server = createApp(openDb(":memory:"), { webDist: dist }).listen(0);
    await new Promise((r) => server.once("listening", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise((r) => server.close(r)));

  it("serves the game at /, admin at /admin, leaderboard at /leaderboard, and keeps unknown API routes as JSON", async () => {
    expect(await (await fetch(`${base}/`)).text()).toContain("game");
    expect(await (await fetch(`${base}/admin`)).text()).toContain("admin");
    expect(await (await fetch(`${base}/leaderboard`)).text()).toContain("leaderboard");
    expect(await (await fetch(`${base}/leaderboard?me=Ana%202`)).text()).toContain("leaderboard");
    const api = await fetch(`${base}/api/nope`);
    expect(api.status).toBe(404);
    expect(api.headers.get("content-type")).toMatch(/json/);
  });
});
