import { describe, expect, it } from 'vitest';

import { dayBefore, dayIn } from './calendarDay';
import * as format from './index';

describe('dayIn', () => {
  it('is the day an instant falls on in the clock of a zone', () => {
    const late = new Date('2026-12-24T23:30:00Z');
    expect(dayIn(late, 'Europe/Madrid')).toBe('2026-12-25');
    expect(dayIn(late, 'Atlantic/Canary')).toBe('2026-12-24');
    expect(dayIn(late, 'America/Los_Angeles')).toBe('2026-12-24');
  });

  it('without a zone, is the day of the device', () => {
    const at = new Date(2026, 0, 31, 23, 59);
    expect(dayIn(at)).toBe('2026-01-31');
  });
});

describe('dayBefore', () => {
  it('is the day before on the calendar, across months, years and leap days', () => {
    expect(dayBefore('2026-12-25')).toBe('2026-12-24');
    expect(dayBefore('2026-12-01')).toBe('2026-11-30');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
  });

  it('is not moved by a change of the clock: the day after one of 23 hours', () => {
    expect(dayBefore('2026-03-30')).toBe('2026-03-29');
  });
});

it('is exported with the other formatters', () => {
  expect(format.dayIn).toBe(dayIn);
  expect(format.dayBefore).toBe(dayBefore);
});
