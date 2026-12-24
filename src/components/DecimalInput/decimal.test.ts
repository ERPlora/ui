import { describe, expect, it } from 'vitest';

import { decimalFieldText, serverDecimal, serverWhole } from './decimal';

describe('serverDecimal: what a decimal field sends', () => {
  it('reads a comma or a point as the decimal mark, as the server writes a decimal', () => {
    expect(['5,2', '5.2', ' 7,50 ', '21', '0,125', '100'].map(serverDecimal)).toEqual(['5.2', '5.2', '7.50', '21', '0.125', '100']);
  });

  it('reads a figure below zero, as a coordinate is written', () => {
    expect(['-3,7074', '-3.7074', '-5'].map(serverDecimal)).toEqual(['-3.7074', '-3.7074', '-5']);
  });

  it('sends nothing for an empty field', () => {
    expect(['', '   '].map(serverDecimal)).toEqual([null, null]);
  });

  it('sends what is not a figure as typed, so the server refuses it under its field', () => {
    expect(['abc', '5,2,3', '1.250,5', '--5', ',5', '5,', '5 %'].map(serverDecimal)).toEqual([
      'abc',
      '5,2,3',
      '1.250,5',
      '--5',
      ',5',
      '5,',
      '5 %',
    ]);
  });
});

describe('serverWhole: what a whole-number field sends', () => {
  it('sends a whole number as a number', () => {
    expect(['12', ' 7 ', '0', '-3'].map(serverWhole)).toEqual([12, 7, 0, -3]);
  });

  it('sends nothing for an empty field', () => {
    expect(['', '  '].map(serverWhole)).toEqual([null, null]);
  });

  it('sends a figure with decimals or what is no figure as typed, so the server refuses it under its field, never another number', () => {
    expect(['1,5', '2.5', '1.000', 'abc', '15 min'].map(serverWhole)).toEqual(['1,5', '2.5', '1.000', 'abc', '15 min']);
  });
});

describe('decimalFieldText: a stored decimal as its field shows it', () => {
  it('in the page’s decimal mark, without the zeros it does not need', () => {
    expect([decimalFieldText('21.00', 'es'), decimalFieldText('5.20', 'es'), decimalFieldText('0.500', 'es-ES')]).toEqual(['21', '5,2', '0,5']);
    expect([decimalFieldText('5.20', 'en'), decimalFieldText(7.5, 'es'), decimalFieldText(7.5, 'en')]).toEqual(['5.2', '7,5', '7.5']);
  });

  it('ungrouped, as a person types it', () => {
    expect([decimalFieldText('1500.000', 'es'), decimalFieldText('12345.5', 'en')]).toEqual(['1500', '12345.5']);
    expect(decimalFieldText(-3.7074, 'es')).toBe('-3,7074');
  });

  it('keeps every digit of a figure longer than a number can hold', () => {
    expect(decimalFieldText('9123456789012345678', 'es')).toBe('9123456789012345678');
  });

  it('nothing stored is an empty field; what is no figure stays as it came', () => {
    expect([decimalFieldText(null, 'es'), decimalFieldText(undefined, 'es'), decimalFieldText('', 'es'), decimalFieldText('abc', 'es')]).toEqual([
      '',
      '',
      '',
      'abc',
    ]);
  });
});
