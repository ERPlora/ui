// The conversation as it is painted: by days, each with its messages, and a text with its web addresses as links. Days
// and hours are those of the clock of `timeZone` (an IANA zone, the business's in the Hub); without one, the device's.
import { formatDateTime } from '../format';
import type { SupportChatMessage } from './types';

export interface ThreadItem {
  message: SupportChatMessage;
  /** The first of the messages the same person wrote in a row: the one that says who it is. */
  first: boolean;
}

export interface ThreadDay {
  key: string;
  date: Date;
  items: ThreadItem[];
}

const dayFormats = new Map<string, Intl.DateTimeFormat>();

/** The day `date` falls on in `timeZone` (`2026-12-24`). */
function dayOf(date: Date, timeZone?: string): string {
  const key = timeZone ?? '';
  let format = dayFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone });
    dayFormats.set(key, format);
  }
  return format.format(date);
}

/** The day before `day` (`2026-12-24`) on any calendar. */
function dayBefore(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}

/** The messages, oldest first, by the days of `timeZone`. */
export function threadDays(messages: readonly SupportChatMessage[], timeZone?: string): ThreadDay[] {
  const days: ThreadDay[] = [];
  for (const message of messages) {
    const date = new Date(message.created_at);
    const key = dayOf(date, timeZone);
    let day = days.at(-1);
    if (day?.key !== key) {
      day = { key, date, items: [] };
      days.push(day);
    }
    const before = day.items.at(-1)?.message;
    const first = before?.author !== message.author || before.author_name !== message.author_name;
    day.items.push({ message, first });
  }
  return days;
}

/** «Today», «Yesterday» or the date, on the calendar of `timeZone`. */
export function dayLabel(
  date: Date,
  now: Date,
  words: { locale: string; today: string; yesterday: string; timeZone?: string },
): string {
  const day = dayOf(date, words.timeZone);
  const today = dayOf(now, words.timeZone);
  if (day === today) return words.today;
  if (day === dayBefore(today)) return words.yesterday;
  return new Intl.DateTimeFormat(words.locale, { dateStyle: 'long', timeZone: words.timeZone }).format(date);
}

/** The hour of a message on the clock of `timeZone`. */
export function timeLabel(createdAt: string, locale: string, timeZone?: string): string {
  return formatDateTime(createdAt, locale, { only: 'time', timeZone });
}

export interface TextPart {
  text: string;
  /** Only on a web address. */
  href?: string;
}

/** A web address up to the next space, without the punctuation that closes its sentence. */
const WEB_ADDRESS = /https?:\/\/[^\s<>"]*[^\s<>".,;:!?()[\]{}'»”…/]\/?/gi;

export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(WEB_ADDRESS)) {
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: match[0], href: match[0] });
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
