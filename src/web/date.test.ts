import { expect, test } from "bun:test";
import { formatToday } from "./date";

test("formats the local date, not the UTC one", () => {
  // In a zone ahead of UTC, just after local midnight is still 7 December in UTC,
  // so a UTC formatter would fail here. Restore the zone so other test files are unaffected.
  const previous = process.env.TZ;
  process.env.TZ = "Asia/Tokyo";
  try {
    const text = formatToday(new Date(2026, 11, 8, 0, 30));
    expect(text).toContain("Tuesday");
    expect(text).toContain("8");
    expect(text).toContain("December");
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
