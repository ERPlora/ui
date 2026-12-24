// The calendar day (`2026-12-24`) an instant falls on in the clock of a time zone, and the day before it: data to group
// and compare by day, never a text for a person (that is `formatDateTime`).

const formats = new Map<string, Intl.DateTimeFormat>();

/** The day `at` falls on in `timeZone`, an IANA zone; the device's without one. */
export function dayIn(at: Date, timeZone?: string): string {
  const key = timeZone ?? '';
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone });
    formats.set(key, format);
  }
  return format.format(at);
}

/** The day before `day` on the calendar, whatever the clock did in between. */
export function dayBefore(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}
