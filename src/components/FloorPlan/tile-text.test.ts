import { describe, expect, it } from 'vitest';

import { floorTable } from './__tests__/tables';
import type { FloorBox, FloorTableShape } from './model';
import { boldWidth, tileText, writtenLines } from './tile-text';

/** The side of the usual table of the plan, in pixels. */
const UNIT = 86.4;

/** What is written on a table `width` by `height` usual tables. */
function written(number: string, { width = 1, height = 1, shape = 'square' as FloorTableShape, short = 'Available', unit = UNIT } = {}) {
  const box: FloorBox = { x: 0, y: 0, width: width * unit, height: height * unit, slot: width * unit, unit };
  return { box, ...tileText(floorTable({ number, short, shape }), box) };
}

/** How tall the number and the line under it are, with the gap between them. */
function block(text: ReturnType<typeof written>, number: string): number {
  return writtenLines(number, text.width / text.number) * text.number + (text.line ? text.box.unit * 0.05 + text.line * 1.6 : 0);
}

describe('tileText', () => {
  it('writes the usual table’s number at a third of its side, with its line under it', () => {
    const text = written('4');
    expect(text.number).toBeCloseTo(UNIT * 0.32);
    expect(text.line).toBeCloseTo(UNIT * 0.12);
  });

  it('writes a wide, a tall or a larger table as large as the usual one, never after its own sides', () => {
    const usual = written('ZZA-12');
    for (const [width, height, shape] of [[2.22, 1, 'rectangle'], [1, 2.22, 'rectangle'], [2, 2, 'round'], [3, 3, 'square']] as const) {
      const text = written('ZZA-12', { width, height, shape });
      expect([text.number, text.line], `${shape} ${width}x${height}`).toEqual([usual.number, usual.line]);
    }
  });

  it('keeps the number and its line inside a table of any size and shape', () => {
    for (const number of ['4', '12', 'ZZA-12', 'Terraza 20', 'Barra']) {
      for (const shape of ['square', 'round', 'rectangle'] as const) {
        for (const [width, height] of [[1, 1], [1, 0.68], [2.22, 1], [0.6, 2.22], [0.67, 0.67]]) {
          const text = written(number, { width, height, shape });
          const at = `${number} on a ${shape} of ${width}x${height}`;
          expect(block(text, number), at).toBeLessThanOrEqual(text.box.height + 0.01);
          expect(text.width, at).toBeLessThanOrEqual(text.box.width);
          expect(text.number, at).toBeGreaterThanOrEqual(9);
        }
      }
    }
  });

  it('shrinks a number too long for its table instead of letting it out, and no other', () => {
    expect(written('Terraza 20').number).toBeLessThan(UNIT * 0.32);
    expect(written('Terraza 20', { width: 2.22 }).number).toBeCloseTo(UNIT * 0.32);
    expect(written('ZZA-1').number).toBeCloseTo(UNIT * 0.32);
  });

  it('writes a number no size fits at the smallest one that is read, in the whole width of its table, to be broken there', () => {
    const text = written('12345678901234567890');
    expect([text.number, text.width, text.line]).toEqual([9, text.box.width, 0]);
  });

  it('a round table has less room where its text begins and ends than in its middle', () => {
    expect(written('Barra', { shape: 'round' }).width).toBeLessThan(written('Barra', { shape: 'round', width: 2, height: 2 }).width / 2 + 1);
    expect(written('Terraza 20', { shape: 'round' }).number).toBeLessThan(written('Terraza 20').number);
  });

  it('leaves out a line that would be too small to read, never the number', () => {
    expect(written('4', { width: 0.5, height: 2 }).line).toBe(0);
    expect(written('4', { width: 0.5, height: 2, short: '0:35' }).line).toBeCloseTo(UNIT * 0.12);
    expect(written('4', { width: 0.4, height: 0.4 }).line).toBe(0);
    for (const width of [1, 2.22]) {
      expect(written('4', { width, unit: 74 }).line).toBe(0);
      expect(written('4', { width, unit: 75 }).line).toBe(9);
      expect(written('4', { width, unit: 48 }).number).toBeCloseTo(48 * 0.32);
    }
  });
});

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
});

describe('writtenLines', () => {
  it('breaks after a hyphen or at a space, as the browser does', () => {
    expect(writtenLines('ZZA-12', 10)).toBe(1);
    expect(writtenLines('ZZA-12', 2.5)).toBe(2);
    expect(writtenLines('Terraza 20', 4.2)).toBe(2);
    expect(writtenLines('12', 1.2)).toBe(1);
  });

  it('a piece wider than the room does not fit in any number of lines', () => {
    expect(writtenLines('Terraza 20', 2)).toBe(Infinity);
  });
});
