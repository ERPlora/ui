import { describe, expect, it } from 'vitest';

import { decimalFieldText } from './decimal';
import { readFigure, serverWhole, twoWaysText } from './figure';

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

describe('serverWhole: what a whole-number field sends', () => {
  const inSpanish = (text: string) => serverWhole(text, 'es');
  const inEnglish = (text: string) => serverWhole(text, 'en');

  it('sends a whole number as a number', () => {
    expect(['12', ' 7 ', '0', '-3'].map(inSpanish)).toEqual([12, 7, 0, -3]);
  });

  it('sends nothing for an empty field', () => {
    expect(['', '  '].map(inSpanish)).toEqual([null, null]);
  });

  it('reads the thousands as the page’s language writes them, since a whole number has no decimals to mistake them for', () => {
    expect(['1.000', '2.500', '12.500', '1.000.000', '1 000', '-1.000'].map(inSpanish)).toEqual([1000, 2500, 12500, 1000000, 1000, -1000]);
    expect(['1,000', '2,500', '1,000,000'].map(inEnglish)).toEqual([1000, 2500, 1000000]);
  });

  it('sends a figure with decimals or what is no figure as typed, so the server refuses it under its field, never another number', () => {
    expect(['1,5', '2.5', '1,000', '1.000,5', '1.00', 'abc', '15 min'].map(inSpanish)).toEqual(['1,5', '2.5', '1,000', '1.000,5', '1.00', 'abc', '15 min']);
    expect(['1.5', '1,000.5', 'abc'].map(inEnglish)).toEqual(['1.5', '1,000.5', 'abc']);
  });

  it('reads in the language of the page when the form does not name one', () => {
    document.documentElement.lang = 'es-ES';
    try {
      expect(serverWhole('1.000')).toBe(1000);
    } finally {
      document.documentElement.lang = '';
    }
  });
});

describe('twoWaysText: what is said under a figure that reads two ways', () => {
  it('says both readings in the language of the page, each as a field writes it back', () => {
    expect(twoWaysText(' 1.250 ', 'es-ES')).toBe(
      'Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.',
    );
    expect(twoWaysText('1,000', 'en')).toBe('This figure can be read in two ways: “1,000” could be 1000 or 1. Write one of the two so there is no doubt.');
  });

  it('says nothing of a figure that reads one way, or of what is no figure', () => {
    expect(['1250', '1.250,5', '12,5', 'Ana', ''].map((text) => twoWaysText(text, 'es'))).toEqual(['', '', '', '', '']);
  });
});
