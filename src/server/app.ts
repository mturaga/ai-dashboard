import { Hono } from "hono";
import type { Database } from "bun:sqlite";
import { addTask, countEvents, listTasks, recordEvent, setTaskDone } from "./db";

// The API. Every route the UI calls lives under /api. /health answers once the app can serve.
export function createApp(db: Database): Hono {
  const app = new Hono();
  app.get("/health", (c) => c.text("ok"));
  app.get("/api/events/count", (c) => c.json(countEvents(db)));

  // Opens: the page posts here once per load; stats folds same-day opens together when it counts.
  app.post("/api/opens", (c) => {
    recordEvent(db, "opened");
    return c.body(null, 204);
  });

  // Tasks
  app.get("/api/tasks", (c) => c.json(listTasks(db)));
  app.post("/api/tasks", async (c) => {
    const body = await readJson(c.req.raw);
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) return c.json({ error: "Task text is required" }, 400);
    return c.json(addTask(db, text), 201);
  });
  app.patch("/api/tasks/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const body = await readJson(c.req.raw);
    if (!Number.isInteger(id) || id <= 0 || typeof body?.done !== "boolean") {
      return c.json({ error: "Send a task id and done: true or false" }, 400);
    }
    const task = setTaskDone(db, id, body.done);
    return task ? c.json(task) : c.json({ error: "Task not found" }, 404);
  });

  return app;
}

/** The request's JSON object, or null when the body is missing or malformed. */
async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
