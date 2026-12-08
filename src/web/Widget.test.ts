import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Widget, WidgetState } from "./Widget";

test("an error state is announced", () => {
  const html = renderToStaticMarkup(createElement(WidgetState, { kind: "error", children: "boom" }));
  expect(html).toContain('role="alert"');
});

test("a not-configured state names the missing variable", () => {
  const html = renderToStaticMarkup(createElement(WidgetState, { kind: "not-configured", variable: "ICS_URL" }));
  expect(html).toContain("ICS_URL");
});

test("the card is labelled by its title heading", () => {
  const html = renderToStaticMarkup(createElement(Widget, { title: "Calendar", children: null }));
  const labelledBy = html.match(/<section[^>]*aria-labelledby="([^"]+)"/)?.[1];
  expect(labelledBy).toBeTruthy();
  expect(html).toMatch(new RegExp(`<h2[^>]*id="${labelledBy}"[^>]*>Calendar</h2>`));
});
