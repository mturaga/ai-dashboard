// The one list of themes and where the choice is kept. Each theme is a token set in styles.css,
// keyed by data-theme on <html>; index.html's boot script applies the saved one before first paint.
export const THEMES = [
  { id: "default", label: "Default (system)" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "christmas", label: "Christmas" },
] as const;

export type Theme = (typeof THEMES)[number]["id"];

// Also read by the boot script in index.html; theme.test.ts runs that script to keep them in step.
export const THEME_KEY = "cockpit.theme";

// A known theme id, or Default for anything else (missing, unknown, unreadable).
export function toTheme(value: unknown): Theme {
  return THEMES.find((t) => t.id === value)?.id ?? "default";
}

// Applies the theme, then saves it. The theme applies even if saving fails; that failure is
// logged rather than shown, since it is a browser preference, not data the user typed.
export function chooseTheme(
  theme: Theme,
  root: { dataset: DOMStringMap } = document.documentElement,
  getStorage: () => Pick<Storage, "setItem"> = () => localStorage,
): void {
  root.dataset.theme = theme;
  try {
    getStorage().setItem(THEME_KEY, theme);
  } catch (e) {
    console.error("Couldn't save the theme", e);
  }
}
