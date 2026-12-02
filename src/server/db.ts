import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

// Every event the app records, named once. The server writes them and `bun run stats` reads them,
// so both import this list instead of typing the strings. Add your product's events here.
export const EVENT_TYPES = ["opened"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

// One SQLite file holds the app's data. Tables are created here, and schema changes
// are additive: add a table or a column, never drop or rename one.
export function openDb(path: string): Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true });
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    at TEXT NOT NULL
  );`);
  db.exec(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT
  );`);
  return db;
}

export function recordEvent(db: Database, type: EventType, at = new Date()): void {
  db.query("INSERT INTO events (type, at) VALUES (?, ?)").run(type, at.toISOString());
}

/** How many events of each type were recorded. Types with none still appear, with 0. */
export function countEvents(db: Database): Record<EventType, number> {
  const counts = Object.fromEntries(EVENT_TYPES.map((t) => [t, 0])) as Record<EventType, number>;
  const rows = db.query("SELECT type, COUNT(*) AS n FROM events GROUP BY type").all() as { type: string; n: number }[];
  for (const row of rows) {
    if ((EVENT_TYPES as readonly string[]).includes(row.type)) counts[row.type as EventType] = row.n;
  }
  return counts;
}

/** Distinct local dates in the 7 days ending today (today and the 6 before it) with an `opened` event before 10:00 local time. */
export function countMorningsOpened(db: Database, now = new Date()): number {
  // Local midnight six days back; the local-date constructor keeps this right across DST changes.
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const type: EventType = "opened";
  // `at` is always a toISOString() UTC string, so comparing it as text orders it by time.
  const rows = db.query("SELECT at FROM events WHERE type = ? AND at >= ?").all(type, start.toISOString()) as { at: string }[];
  const mornings = new Set<string>();
  for (const row of rows) {
    const d = new Date(row.at);
    if (d.getHours() < 10) mornings.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  }
  return mornings.size;
}

// A task is done exactly when it has a completed time; there is no separate done column.
export type Task = {
  id: number;
  text: string;
  done: boolean;
  position: number;
  createdAt: string;
  completedAt: string | null;
};

type TaskRow = { id: number; text: string; position: number; created_at: string; completed_at: string | null };

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    text: row.text,
    done: row.completed_at !== null,
    position: row.position,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export function listTasks(db: Database): Task[] {
  return (db.query("SELECT * FROM tasks ORDER BY position, id").all() as TaskRow[]).map(toTask);
}

/** Adds a task at the end of the list. */
export function addTask(db: Database, text: string, at = new Date()): Task {
  const row = db
    .query(
      `INSERT INTO tasks (text, position, created_at)
       SELECT ?, COALESCE(MAX(position), 0) + 1, ? FROM tasks
       RETURNING *`,
    )
    .get(text, at.toISOString()) as TaskRow;
  return toTask(row);
}

/** Marks a task done or open; a task already done keeps its first completed time. Null if there is no such task. */
export function setTaskDone(db: Database, id: number, done: boolean, at = new Date()): Task | null {
  const row = db
    .query(
      `UPDATE tasks SET completed_at = CASE WHEN ? THEN COALESCE(completed_at, ?) ELSE NULL END
       WHERE id = ? RETURNING *`,
    )
    .get(done ? 1 : 0, at.toISOString(), id) as TaskRow | null;
  return row ? toTask(row) : null;
}
