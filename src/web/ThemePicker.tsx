import { useState } from "react";
import { chooseTheme, THEMES, toTheme, type Theme } from "./theme";

// The header's theme choice: a labelled native select, so it is keyboard-operable and shows the active theme.
export function ThemePicker({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);
  return (
    <label className="theme-picker">
      Theme
      <select
        className="input"
        value={theme}
        onChange={(e) => {
          const next = toTheme(e.target.value);
          chooseTheme(next);
          setTheme(next);
        }}
      >
        {THEMES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}
