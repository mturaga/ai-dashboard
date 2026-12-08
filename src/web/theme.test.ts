import { expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chooseTheme, THEME_KEY, THEMES, toTheme } from "./theme";
import { ThemePicker } from "./ThemePicker";

const root = join(import.meta.dir, "../..");

function fakeStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error("blocked");
  },
  setItem: (): void => {
    throw new Error("blocked");
  },
};

test("known themes pass through and anything else is Default", () => {
  for (const { id } of THEMES) expect(toTheme(id)).toBe(id);
  for (const bad of [null, undefined, "", "neon"]) expect(toTheme(bad)).toBe("default");
});

test("choosing a theme applies it and saves it", () => {
  const fakeRoot = { dataset: {} as DOMStringMap };
  const storage = fakeStorage();
  chooseTheme("christmas", fakeRoot, () => storage);
  expect(fakeRoot.dataset.theme).toBe("christmas");
  expect(storage.map.get(THEME_KEY)).toBe("christmas");
});

test("a theme still applies when it can't be saved", () => {
  const error = spyOn(console, "error").mockImplementation(() => {});
  const fakeRoot = { dataset: {} as DOMStringMap };
  expect(() => chooseTheme("dark", fakeRoot, () => throwing)).not.toThrow();
  expect(fakeRoot.dataset.theme).toBe("dark");
  expect(error).toHaveBeenCalled();
  error.mockRestore();
});

// Runs index.html's real inline boot script against a fake document and storage.
function boot(storage: Pick<Storage, "getItem">) {
  const html = readFileSync(join(root, "index.html"), "utf8");
  const body = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (!body) throw new Error("no inline boot script in index.html");
  const doc = { documentElement: { dataset: {} as DOMStringMap } };
  new Function("document", "localStorage", body)(doc, storage);
  return doc.documentElement.dataset.theme;
}

test("the saved theme is read back before first paint", () => {
  expect(boot(fakeStorage({ [THEME_KEY]: "dark" }))).toBe("dark");
});

test("a missing, unreadable or invalid saved theme falls back to Default", () => {
  expect(boot(fakeStorage())).toBe("default");
  expect(() => boot(throwing)).not.toThrow();
  expect(toTheme(boot(throwing))).toBe("default");
  expect(toTheme(boot(fakeStorage({ [THEME_KEY]: "neon" })))).toBe("default");
});

test("the picker is a labelled select showing the active theme", () => {
  const html = renderToStaticMarkup(createElement(ThemePicker, { initial: "dark" }));
  expect(html).toMatch(/^<label[^>]*>Theme<select[\s\S]*<\/select><\/label>$/);
  for (const { label } of THEMES) expect(html).toContain(label);
  expect(html).toMatch(/<option value="dark" selected="">/);
});

// --- Contrast: reads the token sets out of styles.css and checks the WCAG AA pairs it notes.

function declarations(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block in styles.css`);
  const block = css.slice(start, css.indexOf("}", start));
  return new Map([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

function themes() {
  const css = readFileSync(join(import.meta.dir, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const base = declarations(css, ":root");
  const side = (i: 0 | 1) =>
    new Map([...base].map(([k, v]) => [k, v.match(/^light-dark\(([^,]+),\s*([^)]+)\)$/)?.[i + 1]?.trim() ?? v]));
  const light = side(0);
  const dark = side(1);
  const christmas = new Map([...dark, ...declarations(css, ':root[data-theme="christmas"]')]);
  return { light, dark, christmas };
}

function hex(tokens: Map<string, string>, name: string): string {
  let value = tokens.get(name);
  for (let ref; (ref = value?.match(/^var\((--[\w-]+)\)$/)); ) value = tokens.get(ref[1]!);
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${name} is not a hex colour: ${value}`);
  return value;
}

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const PAIRS: [string, string, number][] = [
  ["--text", "--surface", 4.5],
  ["--text", "--bg", 4.5],
  ["--text-muted", "--surface", 4.5],
  ["--text-muted", "--bg", 4.5],
  ["--accent", "--surface", 4.5],
  ["--on-accent", "--accent-strong", 4.5],
  ["--danger-text", "--danger-bg", 4.5],
  ["--border-strong", "--surface", 3],
  ["--focus", "--surface", 3],
  ["--focus", "--bg", 3],
];

for (const [name, tokens] of Object.entries(themes())) {
  test(`the ${name} theme meets WCAG AA`, () => {
    for (const [fg, bg, min] of PAIRS) {
      const r = ratio(hex(tokens, fg), hex(tokens, bg));
      expect({ pair: `${fg} on ${bg}`, ok: r >= min, r }).toMatchObject({ ok: true });
    }
  });
}
