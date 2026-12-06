import { createApp } from "./app";
import { openDb } from "./database/db";

const dbPath = process.env["DB_PATH"] ?? "jetescape.db";
const port = Number(process.env["PORT"] ?? 8787);

const db = openDb(dbPath);
// Express 5 calls back with the error (e.g. EADDRINUSE) instead of throwing: fail loudly.
createApp(db).listen(port, (err?: Error) => {
  if (err) {
    console.error(`[server] cannot listen on port ${port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`[server] http://localhost:${port}  (db: ${dbPath})`);
});
