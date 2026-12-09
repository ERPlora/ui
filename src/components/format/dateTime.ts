// `formatDateTime`: the one way a page shows a date and time — medium date + short time in the
// person's language («Oct 13, 2026, 10:05 AM», «13 oct 2026, 10:05»), in the device's time zone.
// Pages call it from a cell or a template; they never format by hand.

export interface FormatDateTimeOptions {
  /** IANA time zone; the device's by default (tests pin it). */
  timeZone?: string;
  /** `'time'`: the hour alone («10:05 AM», «10:05»), for an instant whose day the page already says. `'day'`: the day
   *  alone («Nov 30, 2026», «30 nov 2026»), or in figures with `'shortDay'` («11/30/26», «30/11/26»). */
  only?: 'time' | 'day' | 'shortDay';
}

/** What each choice of `only` writes. */
const STYLES: Record<NonNullable<FormatDateTimeOptions['only']> | 'all', Intl.DateTimeFormatOptions> = {
  all: { dateStyle: 'medium', timeStyle: 'short' },
  time: { timeStyle: 'short' },
  day: { dateStyle: 'medium' },
  shortDay: { dateStyle: 'short' },
};
/** A day without an hour: the same one in every time zone. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The language of the app's source texts: what a missing or broken locale falls back to. */
const FALLBACK_LOCALE = 'en';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string, { timeZone, only }: FormatDateTimeOptions): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone ?? ''}|${only ?? ''}`;
  let found = formatters.get(key);
  if (!found) {
    try {
      found = new Intl.DateTimeFormat(locale, { ...STYLES[only ?? 'all'], timeZone });
    } catch (error) {
      // A malformed language tag; a bad time zone is the caller's bug and still throws.
      if (!(error instanceof RangeError) || locale === FALLBACK_LOCALE) throw error;
      found = formatter(FALLBACK_LOCALE, { timeZone, only });
    }
    formatters.set(key, found);
  }
  return found;
}

/**
 * `value` (an ISO 8601 string or a `Date`) in `locale` — `<html lang>` when omitted. Nothing to
 * show gives `''`; a value that is not a date is returned as it came (never «Invalid Date»).
 */
export function formatDateTime(
  value: string | Date | null | undefined,
  locale?: string,
  options: FormatDateTimeOptions = {},
): string {
  if (value === null || value === undefined || value === '') return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === 'string' ? value : '';
  const language = locale || (typeof document === 'undefined' ? '' : document.documentElement.lang) || FALLBACK_LOCALE;
  const dayAlone = options.only !== undefined && options.only !== 'time' && typeof value === 'string' && DAY.test(value);
  return formatter(language, dayAlone ? { ...options, timeZone: 'UTC' } : options).format(date);
}
