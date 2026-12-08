import { formatToday } from "./date";
import { Tasks } from "./Tasks";
import { toTheme } from "./theme";
import { ThemePicker } from "./ThemePicker";

// The page. Each widget is its own component that loads its own data and renders through
// the shared Widget card. A brief goes first in the grid with `wide` so it spans the top;
// the other widgets follow it in the grid.
export function App() {
  return (
    <main className="page">
      <header className="page-header">
        <h1>Cockpit</h1>
        <p>{formatToday(new Date())}</p>
        {/* Starts from what index.html's boot script applied, so storage is read in one place. */}
        <ThemePicker initial={toTheme(document.documentElement.dataset.theme)} />
      </header>
      <div className="widget-grid">
        <Tasks />
      </div>
    </main>
  );
}
