import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { createApp } from "./app";
import { openDb, recordEvent, type Task } from "./db";

let dir: string;
let db: Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "app-test-"));
  db = openDb(join(dir, "app.db"));
});

afterEach(() => {
  db.close(); // close before deleting: Windows refuses to delete an open file
  rmSync(dir, { recursive: true, force: true });
});

test("health answers ok", async () => {
  const res = await createApp(db).request("/health");
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("ok");
});

test("events are counted by type, with zeros for types not seen", async () => {
  expect(await (await createApp(db).request("/api/events/count")).json()).toEqual({ opened: 0 });
  recordEvent(db, "opened");
  recordEvent(db, "opened");
  expect(await (await createApp(db).request("/api/events/count")).json()).toEqual({ opened: 2 });
});

test("stats prints the same format with no database at all", () => {
  const empty = mkdtempSync(join(tmpdir(), "stats-test-"));
  try {
    const p = Bun.spawnSync(["bun", "scripts/stats.ts"], { env: { ...process.env, DATA_DIR: empty }, stdout: "pipe" });
    expect(p.stdout.toString().trim()).toBe("opened 0");
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

function send(method: string, path: string, body?: unknown) {
  return createApp(db).request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function listTasks(): Promise<Task[]> {
  return (await createApp(db).request("/api/tasks")).json();
}

test("adding a task stores it trimmed and open", async () => {
  const res = await send("POST", "/api/tasks", { text: "  Write plan  " });
  expect(res.status).toBe(201);
  const task = (await res.json()) as Task;
  expect(task).toMatchObject({ text: "Write plan", done: false, completedAt: null });
  expect(await listTasks()).toEqual([task]);
});

test("tasks are listed in the order they were added", async () => {
  await send("POST", "/api/tasks", { text: "first" });
  await send("POST", "/api/tasks", { text: "second" });
  const tasks = await listTasks();
  expect(tasks.map((t) => t.text)).toEqual(["first", "second"]);
  expect(tasks[0]!.position).toBeLessThan(tasks[1]!.position);
});

test("a task without text, or a malformed body, is refused and nothing is stored", async () => {
  expect((await send("POST", "/api/tasks", { text: "   " })).status).toBe(400);
  expect((await send("POST", "/api/tasks", {})).status).toBe(400);
  expect((await send("POST", "/api/tasks", "{not json")).status).toBe(400);
  expect((await send("POST", "/api/tasks", { text: "x".repeat(501) })).status).toBe(400);
  expect(await listTasks()).toEqual([]);
});

test("completing a task marks it done, and it can be reopened", async () => {
  const { id } = (await (await send("POST", "/api/tasks", { text: "Ship it" })).json()) as Task;

  const done = await send("PATCH", `/api/tasks/${id}`, { done: true });
  expect(done.status).toBe(200);
  const completed = (await done.json()) as Task;
  expect(completed.done).toBe(true);
  expect(completed.completedAt).not.toBeNull();
  expect(await listTasks()).toEqual([completed]);

  const again = (await (await send("PATCH", `/api/tasks/${id}`, { done: true })).json()) as Task;
  expect(again.completedAt).toBe(completed.completedAt);

  const reopened = (await (await send("PATCH", `/api/tasks/${id}`, { done: false })).json()) as Task;
  expect(reopened).toMatchObject({ done: false, completedAt: null });
});

test("completing an unknown task is 404, and done must be true or false", async () => {
  expect((await send("PATCH", "/api/tasks/999", { done: true })).status).toBe(404);
  const { id } = (await (await send("POST", "/api/tasks", { text: "a" })).json()) as Task;
  expect((await send("PATCH", `/api/tasks/${id}`, { done: "yes" })).status).toBe(400);
  expect((await send("PATCH", "/api/tasks/abc", { done: true })).status).toBe(400);
});

test("open and completed tasks survive a restart", async () => {
  await send("POST", "/api/tasks", { text: "stays open" });
  const { id } = (await (await send("POST", "/api/tasks", { text: "gets done" })).json()) as Task;
  await send("PATCH", `/api/tasks/${id}`, { done: true });
  const before = await listTasks();

  db.close();
  db = openDb(join(dir, "app.db")); // reassigned so afterEach closes this handle too

  const after = await listTasks();
  expect(after).toEqual(before);
  expect(after.map((t) => [t.text, t.done])).toEqual([
    ["stays open", false],
    ["gets done", true],
  ]);
});
