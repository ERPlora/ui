import { describe, expect, it } from 'vitest';

import { dayLabel, textParts, threadDays, timeLabel } from './thread';
import type { SupportChatMessage } from './types';

/** The device's own clock, as the person reads it: no time zone to pin. */
const at = (day: number, hour = 10, minute = 5) => new Date(2026, 11, day, hour, minute);

function message(id: string, when: Date, author: 'customer' | 'agent' = 'customer', name = 'Ana'): SupportChatMessage {
  return { id, author, author_name: name, text: id, created_at: when.toISOString(), attachments: [] };
}

describe('threadDays', () => {
  it('nothing written, no days', () => {
    expect(threadDays([])).toEqual([]);
  });

  it('splits the messages by the day of the device, in their order', () => {
    const days = threadDays([message('a', at(1, 23, 59)), message('b', at(2, 0, 1)), message('c', at(2, 9))]);
    expect(days.map((day) => day.items.map((item) => item.message.id))).toEqual([['a'], ['b', 'c']]);
    expect(days.map((day) => day.date.getDate())).toEqual([1, 2]);
    expect(new Set(days.map((day) => day.key)).size).toBe(2);
  });

  it('marks the first message of each person in a row, again on a new day', () => {
    const days = threadDays([
      message('a', at(1), 'agent', 'Marta'),
      message('b', at(1), 'agent', 'Marta'),
      message('c', at(1), 'agent', 'Luis'),
      message('d', at(1)),
      message('e', at(1), 'agent', 'Luis'),
      message('f', at(2), 'agent', 'Luis'),
    ]);
    const firsts = days.flatMap((day) => day.items).filter((item) => item.first);
    expect(firsts.map((item) => item.message.id)).toEqual(['a', 'c', 'd', 'e', 'f']);
  });
});

describe('dayLabel', () => {
  const words = { locale: 'es', today: 'Hoy', yesterday: 'Ayer' };

  it('says today and yesterday in words, and any other day by its date', () => {
    expect(dayLabel(at(2, 0, 1), at(2, 23), words)).toBe('Hoy');
    expect(dayLabel(at(1, 23, 59), at(2, 0, 1), words)).toBe('Ayer');
    expect(dayLabel(at(1), at(3), words)).toBe('1 de diciembre de 2026');
    expect(dayLabel(at(1), at(3), { ...words, locale: 'en' })).toBe('December 1, 2026');
  });

  it('yesterday crosses the month', () => {
    expect(dayLabel(new Date(2026, 10, 30, 12), at(1), words)).toBe('Ayer');
  });
});

describe('timeLabel', () => {
  it('is the hour of the device, as the language writes it', () => {
    expect(timeLabel(at(1, 18, 5).toISOString(), 'es')).toBe('18:05');
    expect(timeLabel(at(1, 18, 5).toISOString(), 'en').replace(/\s/g, ' ')).toBe('6:05 PM');
    expect(timeLabel(at(1, 9, 5).toISOString(), 'es')).toBe('9:05');
  });
});

describe('on the clock of a time zone', () => {
  /** Half past eleven at night in the Canaries, half past midnight of the next day in Madrid, the afternoon in Los Angeles. */
  const LATE = '2026-12-24T23:30:00Z';
  const words = { locale: 'es', today: 'Hoy', yesterday: 'Ayer' };
  const sent = (id: string, iso: string) => ({ ...message(id, new Date(iso)), created_at: iso });

  it('the hour of a message is the one the clock of the zone shows', () => {
    expect(timeLabel(LATE, 'es', 'Europe/Madrid')).toBe('0:30');
    expect(timeLabel(LATE, 'es', 'Atlantic/Canary')).toBe('23:30');
    expect(timeLabel(LATE, 'en', 'America/Los_Angeles').replace(/\s/g, ' ')).toBe('3:30 PM');
  });

  it('splits the messages by the days of the zone', () => {
    const messages = [sent('a', '2026-12-24T22:30:00Z'), sent('b', LATE)];
    expect(threadDays(messages, 'Europe/Madrid').map((day) => day.items.map((item) => item.message.id))).toEqual([['a'], ['b']]);
    expect(threadDays(messages, 'America/Los_Angeles').map((day) => day.items.map((item) => item.message.id))).toEqual([['a', 'b']]);
  });

  it('today, yesterday and the date are the days of the zone', () => {
    const now = new Date('2026-12-25T10:00:00Z');
    expect(dayLabel(new Date(LATE), now, { ...words, timeZone: 'Europe/Madrid' })).toBe('Hoy');
    expect(dayLabel(new Date(LATE), now, { ...words, timeZone: 'America/Los_Angeles' })).toBe('Ayer');
    const later = new Date('2026-12-28T10:00:00Z');
    expect(dayLabel(new Date(LATE), later, { ...words, timeZone: 'Europe/Madrid' })).toBe('25 de diciembre de 2026');
    expect(dayLabel(new Date(LATE), later, { ...words, timeZone: 'America/Los_Angeles' })).toBe('24 de diciembre de 2026');
  });

  it('today is the day of the zone wherever the device is: a day apart at each end of the world', () => {
    const now = new Date('2026-12-25T11:00:00Z');
    const sent = new Date('2026-12-25T10:30:00Z');
    expect(dayLabel(sent, now, { ...words, timeZone: 'Pacific/Kiritimati' })).toBe('Hoy');
    expect(dayLabel(sent, now, { ...words, timeZone: 'Pacific/Pago_Pago' })).toBe('Ayer');
  });

  it('yesterday in the zone crosses the month', () => {
    const lastOfNovember = new Date('2026-11-30T23:30:00Z');
    const now = new Date('2026-12-02T09:00:00Z');
    expect(dayLabel(lastOfNovember, now, { ...words, timeZone: 'Europe/Madrid' })).toBe('Ayer');
    expect(dayLabel(lastOfNovember, now, { ...words, timeZone: 'America/Los_Angeles' })).toBe('30 de noviembre de 2026');
  });
});

describe('textParts', () => {
  it('a text without addresses is one part', () => {
    expect(textParts('Hola\n¿qué tal?')).toEqual([{ text: 'Hola\n¿qué tal?' }]);
  });

  it('a web address is a link, without the punctuation of its sentence', () => {
    expect(textParts('Mira https://erplora.com/ayuda?a=1#b. Y (http://x.es/y), ¿vale?')).toEqual([
      { text: 'Mira ' },
      { text: 'https://erplora.com/ayuda?a=1#b', href: 'https://erplora.com/ayuda?a=1#b' },
      { text: '. Y (' },
      { text: 'http://x.es/y', href: 'http://x.es/y' },
      { text: '), ¿vale?' },
    ]);
  });

  it('only a web address: any other scheme stays as text', () => {
    for (const text of ['javascript:alert(1)', 'javascript://x%0aalert(1)', 'ftp://x.es/y', 'data:text/html,x', 'erplora.com', 'https://']) {
      expect(textParts(text)).toEqual([{ text }]);
    }
  });
});
