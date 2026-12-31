import { describe, expect, it } from 'vitest';

import { formatPercent } from './percent';

const NBSP = ' ';

describe('formatPercent', () => {
  it('writes the sign as the person’s language does: right after the number in English, a space before it in Spanish', () => {
    expect(formatPercent(21, 'en')).toBe('21%');
    expect(formatPercent(21, 'es-ES')).toBe(`21${NBSP}%`);
  });

  it('reads the text of a decimal the server sent, with up to two decimals and none it does not need', () => {
    expect(formatPercent('21.00', 'en')).toBe('21%');
    expect(formatPercent('12.50', 'es-ES')).toBe(`12,5${NBSP}%`);
    expect(formatPercent('5.2', 'en')).toBe('5.2%');
    expect(formatPercent(0.125, 'en')).toBe('0.13%');
    expect(formatPercent('-15', 'en')).toBe('-15%');
  });

  it('writes a fixed number of decimals when asked', () => {
    expect(formatPercent('21', 'en', { decimals: 2 })).toBe('21.00%');
    expect(formatPercent(5.2, 'es-ES', { decimals: 2 })).toBe(`5,20${NBSP}%`);
  });

  it('what is no number stays as it came', () => {
    expect(formatPercent('', 'en')).toBe('');
    expect(formatPercent('n/a', 'en')).toBe('n/a');
  });
});
