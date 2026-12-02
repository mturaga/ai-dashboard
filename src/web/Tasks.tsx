import { useEffect, useState, type FormEvent } from "react";
import type { Task } from "../server/db";

/** Sends a request and returns the JSON body, or throws with the server's error message. */
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof body?.error === "string" ? body.error : `Request failed (${res.status})`);
  return body as T;
}

// The tasks widget: loads its own list, adds tasks and ticks them off. The screen always
// follows what the server returned.
export function Tasks() {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    request<Task[]>("/api/tasks")
      .then(setTasks)
      .catch((e: Error) => setError(`Couldn't load tasks: ${e.message}`));
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    try {
      const created = await request<Task>("/api/tasks", { method: "POST", body: JSON.stringify({ text }) });
      setTasks((prev) => [...(prev ?? []), created]);
      setText("");
      setError(null);
    } catch (err) {
      setError(`Couldn't save the task: ${(err as Error).message}`);
    }
  }

  async function toggle(task: Task) {
    try {
      const updated = await request<Task>(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ done: !task.done }),
      });
      setTasks((prev) => prev?.map((t) => (t.id === updated.id ? updated : t)) ?? null);
      setError(null);
    } catch (err) {
      setError(`Couldn't update the task: ${(err as Error).message}`);
    }
  }

  return (
    <section aria-labelledby="tasks-heading">
      <h2 id="tasks-heading">Tasks</h2>
      <form onSubmit={add} style={{ display: "flex", gap: "0.5rem" }}>
        <label htmlFor="new-task" style={{ position: "absolute", left: -10000 }}>
          New task
        </label>
        <input
          id="new-task"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a task"
          style={{ flex: 1, minWidth: 0, padding: "0.4rem" }}
        />
        <button type="submit">Add</button>
      </form>
      {error && (
        <p role="alert" style={{ color: "#b00020" }}>
          {error}
        </p>
      )}
      {tasks === null ? (
        !error && <p>Loading…</p>
      ) : tasks.length === 0 ? (
        <p>No tasks yet</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {tasks.map((task) => (
            <li key={task.id} style={{ padding: "0.25rem 0" }}>
              <label style={{ display: "flex", gap: "0.5rem", alignItems: "baseline", overflowWrap: "anywhere" }}>
                <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
                <span style={{ textDecoration: task.done ? "line-through" : undefined }}>{task.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
