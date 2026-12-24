// `formatTimeZone`: a time zone named as erplora.com names it where the business picks it, by its city in the person's
// language and the name of its time.
import { describe, expect, it } from 'vitest';

import * as components from '../index';
import * as barrel from './index';
import { formatTimeZone } from './timeZone';

const WINTER = new Date('2026-01-15T12:00:00Z');
const SUMMER = new Date('2026-07-15T12:00:00Z');

describe('formatTimeZone', () => {
  it('is exported from its folder and from @erplora/ui/components', () => {
    expect(barrel.formatTimeZone).toBe(formatTimeZone);
    expect(components.formatTimeZone).toBe(formatTimeZone);
  });

  it('names a zone by its city and the name of its time, true all year', () => {
    expect(formatTimeZone('Europe/Madrid', 'en', WINTER)).toBe('Madrid (Central European Time)');
    expect(formatTimeZone('Europe/Madrid', 'en', SUMMER)).toBe('Madrid (Central European Time)');
    expect(formatTimeZone('Europe/Madrid', 'es', SUMMER)).toBe('Madrid (hora de Europa central)');
    expect(formatTimeZone('Europe/Helsinki', 'es', WINTER)).toBe('Helsinki (hora de Europa oriental)');
  });

  it('says the city in the language of the person, which tells apart two places on the same time', () => {
    expect(formatTimeZone('Atlantic/Canary', 'es', SUMMER)).toBe('Canarias (hora de Europa occidental)');
    expect(formatTimeZone('Atlantic/Canary', 'en', SUMMER)).toBe('Canaries (Western European Time)');
    expect(formatTimeZone('Europe/Lisbon', 'es', SUMMER)).toBe('Lisboa (hora de Europa occidental)');
  });

  it('names the city by the end of the zone where CLDR gives it no name of its own', () => {
    expect(formatTimeZone('America/New_York', 'en', WINTER)).toBe('New York (Eastern Time)');
  });

  it('leaves what is no zone as it came', () => {
    expect(formatTimeZone('Mars/Olympus', 'es', SUMMER)).toBe('Mars/Olympus');
    expect(formatTimeZone('', 'en', SUMMER)).toBe('');
  });
});
