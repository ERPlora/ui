import { describe, expect, it } from 'vitest';

import { instantOf, tomorrowAt, wallClock } from './sendLater';

const iso = (date: Date): string => date.toISOString();

describe('wallClock', () => {
  it('is the instant as the clock of the business’s zone reads it', () => {
    expect(wallClock(new Date('2026-12-13T23:30:00Z'), 'Europe/Madrid')).toBe('2026-12-14T00:30');
    expect(wallClock(new Date('2026-07-01T06:05:59Z'), 'Europe/Madrid')).toBe('2026-07-01T08:05');
    expect(wallClock(new Date('2026-12-14T04:00:00Z'), 'America/New_York')).toBe('2026-12-13T23:00');
  });
});

describe('instantOf', () => {
  it('is the instant at which the zone’s clock reads that time', () => {
    expect(iso(instantOf('2026-12-14T08:00', 'Europe/Madrid'))).toBe('2026-12-14T07:00:00.000Z');
    expect(iso(instantOf('2026-07-01T08:00', 'Europe/Madrid'))).toBe('2026-07-01T06:00:00.000Z');
    expect(iso(instantOf('2026-12-14T08:00', 'America/New_York'))).toBe('2026-12-14T13:00:00.000Z');
    expect(iso(instantOf('2026-12-14T08:00', 'Atlantic/Canary'))).toBe('2026-12-14T08:00:00.000Z');
  });

  it('follows the clock change of the day itself', () => {
    expect(iso(instantOf('2026-03-29T08:00', 'Europe/Madrid'))).toBe('2026-03-29T06:00:00.000Z');
    expect(iso(instantOf('2026-10-25T08:00', 'Europe/Madrid'))).toBe('2026-10-25T07:00:00.000Z');
    expect(iso(instantOf('2026-03-29T01:30', 'Europe/Madrid'))).toBe('2026-03-29T00:30:00.000Z');
  });
});

describe('tomorrowAt', () => {
  it('is that time on the next day of the business’s calendar, not the device’s', () => {
    expect(iso(tomorrowAt(new Date('2026-12-13T10:00:00Z'), 'Europe/Madrid', '13:00'))).toBe('2026-12-14T12:00:00.000Z');
    expect(iso(tomorrowAt(new Date('2026-12-13T23:30:00Z'), 'Europe/Madrid', '08:00'))).toBe('2026-12-15T07:00:00.000Z');
    expect(iso(tomorrowAt(new Date('2026-12-14T03:00:00Z'), 'America/New_York', '08:00'))).toBe('2026-12-14T13:00:00.000Z');
  });

  it('turns the month and the year', () => {
    expect(iso(tomorrowAt(new Date('2026-12-31T10:00:00Z'), 'Europe/Madrid', '08:00'))).toBe('2027-01-01T07:00:00.000Z');
    expect(iso(tomorrowAt(new Date('2026-02-28T10:00:00Z'), 'Europe/Madrid', '08:00'))).toBe('2026-03-01T07:00:00.000Z');
  });
});
