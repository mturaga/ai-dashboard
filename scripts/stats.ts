// `bun run stats`: prints the PRD's bet signal in the same two-line format whether or not any data
// exists yet (0/7 on a fresh clone, without creating data/). The morning rule lives in db.ts.
// stale_reviews_over_24h stays n/a until Phase 3 records review sightings.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { countMorningsOpened, openDb } from "../src/server/db";

const path = join(process.env.DATA_DIR ?? "data", "app.db");
let mornings = 0;
if (existsSync(path)) {
  const db = openDb(path);
  mornings = countMorningsOpened(db);
  db.close();
}
console.log(`mornings_opened_last_7_days: ${mornings}/7`);
console.log("stale_reviews_over_24h: n/a");
