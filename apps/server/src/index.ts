import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app";
import { openDb } from "./database/db";

const dbPath = process.env["DB_PATH"] ?? "jetescape.db";
const port = Number(process.env["PORT"] ?? 8787);
// `npm run build` writes the game here; when it exists the server also serves / and /admin.
const webDist = process.env["WEB_DIST"] ?? fileURLToPath(new URL("../../web/dist", import.meta.url));
const serveWeb = existsSync(join(webDist, "index.html"));

const db = openDb(dbPath);
// Express 5 calls back with the error (e.g. EADDRINUSE) instead of throwing: fail loudly.
createApp(db, { webDist: serveWeb ? webDist : undefined }).listen(port, (err?: Error) => {
  if (err) {
    console.error(`[server] cannot listen on port ${port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`[server] http://localhost:${port}  (db: ${dbPath})`);
  console.log(serveWeb ? `[server] serving game from ${webDist}` : "[server] API only (run `npm run build` to serve the game)");
});
