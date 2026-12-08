import { expect, test } from "bun:test";
import { formatToday } from "./date";

test("formats the local date, not the UTC one", () => {
  // Just after local midnight: a UTC formatter would give 7 December on machines ahead of UTC.
  const text = formatToday(new Date(2026, 11, 8, 0, 30));
  expect(text).toContain("Tuesday");
  expect(text).toContain("8");
  expect(text).toContain("December");
});
