// Today's date for the page header, in the machine's local time zone, e.g. "Tuesday, 8 December".
// en-GB alone gives "Tuesday 8 December", so the weekday and the day + month are joined here.
export function formatToday(now: Date): string {
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(now);
  const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(now);
  return `${weekday}, ${dayMonth}`;
}
