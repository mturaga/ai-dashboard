import { useEffect, useState, type FormEvent } from "react";
import type { Task } from "../server/db";
import { Widget, WidgetState } from "./Widget";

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
    <Widget title="Tasks">
      <form onSubmit={add} className="task-form">
        <label htmlFor="new-task" className="visually-hidden">
          New task
        </label>
        <input
          id="new-task"
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a task"
        />
        <button type="submit" className="button">
          Add
        </button>
      </form>
      {error && <WidgetState kind="error">{error}</WidgetState>}
      {tasks === null ? (
        !error && <WidgetState kind="loading" />
      ) : tasks.length === 0 ? (
        <WidgetState kind="empty">No tasks yet. Add your first one above.</WidgetState>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className={task.done ? "task task--done" : "task"}>
              <label className="task-label">
                <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
                <span className="task-text">{task.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  );
}
