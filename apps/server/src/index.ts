import { createApp } from "./app";
import { openDb } from "./database/db";

const dbPath = process.env["DB_PATH"] ?? "jetescape.db";
const port = Number(process.env["PORT"] ?? 8787);

const db = openDb(dbPath);
createApp(db).listen(port, () => console.log(`[server] http://localhost:${port}  (db: ${dbPath})`));
