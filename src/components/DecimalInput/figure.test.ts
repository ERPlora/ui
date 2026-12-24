import { describe, expect, it } from 'vitest';

import { decimalFieldText } from './decimal';
import { readFigure } from './figure';

const values = (texts: string[], locale = 'es') =>
  texts.map((text) => {
    const read = readFigure(text, locale);
    return read.ok ? read.value : read.reason;
  });

describe('readFigure: a figure that can be large', () => {
  it('reads a comma or a point as the decimal mark, as many decimals as typed, also below zero', () => {
    expect(values(['12,5', '12.5', ' 7,50 ', '1250', '-3,7074', '0,125', '1250.12345'])).toEqual(['12.5', '12.5', '7.50', '1250', '-3.7074', '0.125', '1250.12345']);
  });

  it('reads the thousands of a figure that cannot be read otherwise, whatever the page’s language', () => {
    const texts = ['1.250,75', '1,250.75', '1.234.567', '2 500,5', '-1.250,5', '1.250,12345'];
    const read = ['1250.75', '1250.75', '1234567', '2500.5', '-1250.5', '1250.12345'];
    expect(values(texts, 'es')).toEqual(read);
    expect(values(texts, 'en')).toEqual(read);
  });

  it('does not guess a figure whose only mark is the thousands one of the page, with three digits after it', () => {
    expect(readFigure('1.250', 'es')).toEqual({ ok: false, reason: 'two_ways', grouped: '1250', decimal: '1.250' });
    expect(readFigure(' -12.500 ', 'es')).toEqual({ ok: false, reason: 'two_ways', grouped: '-12500', decimal: '-12.500' });
    expect(readFigure('1,250', 'en')).toEqual({ ok: false, reason: 'two_ways', grouped: '1250', decimal: '1.250' });
  });

  it('reads the decimal mark of the page as decimal, and what cannot be thousands', () => {
    expect([...values(['1,250', '0.125', '1250.125'], 'es'), ...values(['1.250', '0,125'], 'en')]).toEqual(['1.250', '0.125', '1250.125', '1.250', '0.125']);
  });

  it('reads back what the field writes, so settling a doubt by copying a reading works', () => {
    const read = readFigure('1.250', 'es');
    if (read.ok || read.reason !== 'two_ways') throw new Error('read one way');
    expect(values([read.grouped, read.decimal].map((reading) => decimalFieldText(reading, 'es')))).toEqual(['1250', '1.25']);
  });

  it('keeps every digit of a long figure', () => {
    expect(values(['9123456789012345678'])).toEqual(['9123456789012345678']);
  });

  it('an empty field holds none', () => {
    expect(values(['', '  '])).toEqual([null, null]);
  });

  it('refuses what is no figure', () => {
    expect(values(['tres', '1,2,3', '1.25.3', '5,', ',5', '--5', '5 %', 'XXX', '1.250,5 XXX'])).toEqual(Array(9).fill('not_figure'));
  });
});
