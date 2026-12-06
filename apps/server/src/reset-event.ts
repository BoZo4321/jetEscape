/**
 * npm run reset-event – starts a new event: the leaderboard is empty again,
 * old runs stay in the database. Run on the server, ideally while the server is stopped.
 */
import { randomUUID } from "node:crypto";
import { CHALLENGE_VERSION } from "@jetescape/shared";
import { openDb, transaction } from "./database/db";
import { createEventFromActive, getActiveEvent } from "./repositories/events";

const db = openDb(process.env["DB_PATH"] ?? "jetescape.db");
transaction(db, () => createEventFromActive(db, randomUUID(), CHALLENGE_VERSION, new Date().toISOString()));
console.log(`[reset] new active event ${getActiveEvent(db).id}`);
db.close();
