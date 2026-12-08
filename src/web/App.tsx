import { formatToday } from "./date";
import { Tasks } from "./Tasks";

// The page. Each widget is its own component that loads its own data and renders through
// the shared Widget card. A brief goes first in the grid with `wide` so it spans the top;
// the other widgets follow it in the grid.
export function App() {
  return (
    <main className="page">
      <header className="page-header">
        <h1>Cockpit</h1>
        <p>{formatToday(new Date())}</p>
      </header>
      <div className="widget-grid">
        <Tasks />
      </div>
    </main>
  );
}
