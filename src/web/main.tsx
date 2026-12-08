import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

// Record today's open once per page load (not in an effect, which StrictMode runs twice in dev).
// It is bookkeeping the owner never acts on, so a failure is logged rather than shown.
void fetch("/api/opens", { method: "POST" })
  .then((res) => {
    if (!res.ok) console.error(`Couldn't record today's open (${res.status})`);
  })
  .catch((e) => console.error("Couldn't record today's open", e));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
