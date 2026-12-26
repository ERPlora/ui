import { describe, expect, it } from 'vitest';

import { boldWidth } from './text-width';

describe('boldWidth', () => {
  // Their widths in ems, the widest of Roboto Bold (an Android tablet's) and Noto Sans Bold (a Linux desktop's).
  it.each([
    ['ZZA-12', 3.42],
    ['M12', 2.09],
    ['WC', 1.61],
    ['Terraza 20', 5.16],
    ['Barra', 2.76],
    ['Disponible', 5.27],
    ['Bloqueada', 5.3],
    ['Cuenta pedida', 7.22],
    ['20:00', 2.58],
  ])('never takes «%s» for narrower than a tablet or a desktop writes it, nor for much wider', (text, real) => {
    expect(boldWidth(text)).toBeGreaterThanOrEqual(real);
    expect(boldWidth(text)).toBeLessThanOrEqual(real * 1.2);
  });

  // A Mac's own font in Chrome, wider the smaller it is: extra bold at 11 px, where a table's number breaks at its hyphen.
  it.each([
    ['ZZA-3', 3.283],
    ['HOY-2', 3.386],
    ['10-2', 2.399],
  ])('never takes the number of a table «%s» for narrower than a Mac writes it, nor for much wider', (text, real) => {
    expect(boldWidth(text)).toBeGreaterThanOrEqual(real);
    expect(boldWidth(text)).toBeLessThanOrEqual(real * 1.2);
  });

  // Amounts as the pages format them, with tabular figures: the widest of Roboto Bold and a Mac's own font in Chrome.
  it.each([
    ['€11,325,374.84', 7.839],
    ['11.325.374,84 €', 8.037],
    ['€2,378,328.71', 7.192],
    ['2.378.328,71 €', 7.39],
    ['113.253.748,40 €', 8.684],
    ['−1.234.567,89 €', 8.037],
    ['€1,234.56', 5.01],
  ])('never takes the amount «%s» for narrower than it is written, nor for much wider', (text, real) => {
    expect(boldWidth(text)).toBeGreaterThanOrEqual(real);
    expect(boldWidth(text)).toBeLessThanOrEqual(real * 1.2);
  });
});
