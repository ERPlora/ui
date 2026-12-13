// «Send later» picks its hours on the business's clock, wherever the device is: a wall-clock time `YYYY-MM-DDTHH:MM`
// in an IANA zone and the instant it names, with `Intl`.

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsIn(instant: Date, timeZone: string): Record<string, number> {
  let format = formatters.get(timeZone);
  if (!format) {
    const digits = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' } as const;
    format = new Intl.DateTimeFormat('en-US', { ...digits, hourCycle: 'h23', timeZone });
    formatters.set(timeZone, format);
  }
  const parts = format.formatToParts(instant).filter((part) => part.type !== 'literal');
  return Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]));
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** `instant` as the clock of `timeZone` reads it, to the minute. */
export function wallClock(instant: Date, timeZone: string): string {
  const { year, month, day, hour, minute } = partsIn(instant, timeZone);
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}

/** How far ahead of UTC the clock of `timeZone` is at `instant`, in milliseconds. */
function offsetAt(instant: number, timeZone: string): number {
  const { year, month, day, hour, minute } = partsIn(new Date(instant), timeZone);
  return Date.UTC(year, month - 1, day, hour, minute) - Math.floor(instant / 60_000) * 60_000;
}

/** The instant at which the clock of `timeZone` reads `clock`. The offset is taken twice because the first guess may
 *  land on the other side of that day's clock change. */
export function instantOf(clock: string, timeZone: string): Date {
  const [year, month, day, hour, minute] = clock.split(/[-T:]/).map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  const guess = asUtc - offsetAt(asUtc, timeZone);
  return new Date(asUtc - offsetAt(guess, timeZone));
}

/** `time` (`HH:MM`) on the day after `now` in the calendar of `timeZone`. */
export function tomorrowAt(now: Date, timeZone: string, time: string): Date {
  const [year, month, day] = wallClock(now, timeZone).split(/[-T]/).map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  return instantOf(`${tomorrow}T${time}`, timeZone);
}
