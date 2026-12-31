import { describe, expect, it } from 'vitest';

import { columnWidths, tightColumns, type WidthColumn } from './columnWidths';

const name = (needPx = 0, minPx = 184): WidthColumn => ({ key: 'name', minPx, needPx });
const data = (key: string, minPx: number, needPx: number, maxPx = 320): WidthColumn => ({ key, minPx, needPx, maxPx });

/** What the first column keeps: the table's room less every other column. */
const firstOf = (availablePx: number, widths: Record<string, number>) =>
  availablePx - Object.values(widths).reduce((sum, px) => sum + px, 0);

describe('columnWidths: a data column is as wide as its content, between its minimum and its maximum', () => {
  it('gives a short value the few pixels over its minimum it needs, and the name the rest', () => {
    const widths = columnWidths({ availablePx: 1000, columns: [name(), data('sku', 64, 82), data('price', 80, 60)], firstTakesRest: true });
    expect(widths).toEqual({ sku: 82, price: 80 });
    expect(firstOf(1000, widths)).toBe(838);
  });

  it('stops a long text at its maximum, so a description does not take the whole table', () => {
    expect(columnWidths({ availablePx: 1000, columns: [name(), data('notes', 88, 900, 320)], firstTakesRest: true })).toEqual({ notes: 320 });
  });

  it('never goes under the minimum, even with a column of empty cells', () => {
    expect(columnWidths({ availablePx: 1000, columns: [name(), data('empty', 88, 0)], firstTakesRest: true })).toEqual({ empty: 88 });
  });

  it('with little room, the shortest values are shown whole before a long one grows', () => {
    // 184 + 64 + 88 = 336 of minimums: 30px of room for an SKU that needs 18 more and a text that needs 200 more.
    const widths = columnWidths({ availablePx: 366, columns: [name(), data('sku', 64, 82), data('notes', 88, 288)], firstTakesRest: true });
    expect(widths).toEqual({ sku: 82, notes: 100 });
  });

  it('shares the room evenly between columns that all need more than it holds', () => {
    const widths = columnWidths({ availablePx: 356, columns: [name(), data('a', 64, 164), data('b', 88, 188)], firstTakesRest: true });
    expect(widths).toEqual({ a: 74, b: 98 });
  });

  it('with no room to spare keeps every column at its minimum', () => {
    expect(columnWidths({ availablePx: 336, columns: [name(), data('sku', 64, 82), data('notes', 88, 288)], firstTakesRest: true })).toEqual({ sku: 64, notes: 88 });
    expect(columnWidths({ availablePx: 200, columns: [name(), data('sku', 64, 82)], firstTakesRest: true })).toEqual({ sku: 64 });
  });
});

describe('columnWidths: a column whose content is shorter than its minimum gives the rest to one that would be cut', () => {
  // Reservations at 800 px: «21:00» and «4» kept 88 px each while «+34 611 100 210» read «+34 611 1…».
  const book = (availablePx: number) =>
    columnWidths({
      availablePx,
      columns: [
        name(190, 128),
        data('date', 80, 91),
        data('time', 88, 62),
        data('phone', 88, 121),
        data('party', 88, 56),
        data('table', 88, 200),
        data('status', 88, 90),
      ],
      firstTakesRest: true,
    });

  it('shows the cut one whole with the room the short ones do not use', () => {
    const widths = book(128 + 80 + 88 * 5 + 2);
    expect(widths.phone).toBe(121);
    expect(widths.time).toBe(62);
    expect(widths.party).toBe(56);
    expect(widths.date).toBe(91);
    expect(widths.status).toBe(90);
  });

  it('takes from the short ones only what the cut ones miss, in proportion to what each has spare', () => {
    // A phone 10 px short: the time has 26 px spare and the party 32.
    const widths = columnWidths({
      availablePx: 128 + 88 * 3,
      columns: [name(128, 128), data('time', 88, 62), data('phone', 88, 98), data('party', 88, 56)],
      firstTakesRest: true,
    });
    expect(widths).toEqual({ time: 83, phone: 98, party: 82 });
  });

  it('a name shorter than its minimum gives its spare room too', () => {
    const widths = columnWidths({ availablePx: 128 + 88, columns: [name(70, 128), data('phone', 88, 121)], firstTakesRest: true });
    expect(widths).toEqual({ phone: 121 });
    expect(firstOf(128 + 88, widths)).toBe(95);
  });

  // Online bookings beside the assistant: «Carmen Olmedo Villa…» while the time kept 88 px for «10:45».
  it('a name that would be cut takes what the others do not use', () => {
    const widths = columnWidths({ availablePx: 184 + 88 + 88, columns: [name(210), data('date', 88, 91), data('time', 88, 60)], firstTakesRest: true });
    expect(widths).toEqual({ date: 91, time: 60 });
    expect(firstOf(184 + 88 + 88, widths)).toBe(209);
  });

  // Taxes › Categories on a desk: a description stopped at 20rem with «…» while the name had room to spare.
  it('a long text grows past its maximum into the room the name does not need, and the name keeps the rest', () => {
    const widths = columnWidths({ availablePx: 1000, columns: [name(300), data('notes', 88, 600, 320)], firstTakesRest: true });
    expect(widths).toEqual({ notes: 600 });
    expect(firstOf(1000, widths)).toBe(400);
    expect(columnWidths({ availablePx: 800, columns: [name(300), data('notes', 88, 600, 320)], firstTakesRest: true })).toEqual({ notes: 500 });
  });

  it('lends a long text past its maximum what the others do not use, once they all show whole', () => {
    const widths = columnWidths({
      availablePx: 184 + 88 + 320,
      columns: [name(150), data('time', 88, 60), data('notes', 88, 600, 320)],
      firstTakesRest: true,
    });
    expect(widths).toEqual({ time: 60, notes: 382 });
  });

  it('keeps every column as it was while nothing would be cut', () => {
    expect(columnWidths({ availablePx: 1000, columns: [name(150), data('time', 88, 62), data('party', 88, 56)], firstTakesRest: true })).toEqual({
      time: 88,
      party: 88,
    });
  });

  it('never leaves a column cut while another is wider than its content, whatever the widths', () => {
    let seed = 7;
    const next = (top: number): number => {
      seed = (seed * 16807) % 2147483647;
      return seed % top;
    };
    for (let run = 0; run < 300; run++) {
      const first = name(next(3) ? 40 + next(260) : 0, 96 + next(100));
      const columns = [first, ...Array.from({ length: 1 + next(6) }, (_, index) => data(`c${index}`, 56 + next(60), next(4) ? 20 + next(300) : 0))];
      const minimums = columns.reduce((sum, column) => sum + column.minPx, 0);
      const availablePx = minimums + next(200);
      const firstTakesRest = next(2) === 0;
      const widths = columnWidths({ availablePx, columns, firstTakesRest });
      const width = (column: WidthColumn): number => (column === first ? firstOf(availablePx, widths) : widths[column.key]);
      // A column past its maximum is cut too, while the name's need is known: unknown, the name takes the rest.
      const wants = (column: WidthColumn): number => (first.needPx > 0 ? column.needPx : Math.min(column.needPx, column.maxPx ?? Number.POSITIVE_INFINITY));
      const cut = columns.filter((column) => column.needPx > 0 && width(column) < wants(column) - columns.length);
      if (!cut.length) continue;
      const spare = columns.filter((column) => column.needPx > 0 && width(column) > column.needPx + columns.length);
      expect(spare.map((column) => column.key), `run ${run}: ${cut.map((column) => column.key).join(', ')} cut`).toEqual([]);
    }
  });
});

describe('columnWidths: what is left after every column shows its content', () => {
  it('goes to the record’s identity, the name that takes the rest', () => {
    const widths = columnWidths({ availablePx: 1200, columns: [name(150), data('stock', 72, 90), data('price', 80, 100)], firstTakesRest: true });
    expect(widths).toEqual({ stock: 90, price: 100 });
    expect(firstOf(1200, widths)).toBe(1010);
  });

  it('is spread over every column, in proportion to its width, when the first column is not an identity (a date)', () => {
    // The date needs 100px; the columns 100 + 100 + 100 + 100 = 400 of 800: each one doubles.
    const date = { key: 'date', minPx: 88, needPx: 100 };
    const widths = columnWidths({ availablePx: 800, columns: [date, data('a', 88, 100), data('b', 88, 100), data('c', 88, 100)], firstTakesRest: false });
    expect(widths).toEqual({ a: 200, b: 200, c: 200 });
    expect(firstOf(800, widths)).toBe(200);
  });

  it('lets a first column that is not an identity show its content before the rest is spread', () => {
    const first = { key: 'name', minPx: 128, needPx: 300 };
    const widths = columnWidths({ availablePx: 500, columns: [first, data('a', 88, 100), data('b', 88, 100)], firstTakesRest: false });
    expect(widths).toEqual({ a: 100, b: 100 });
    expect(firstOf(500, widths)).toBe(300);
  });

  it('rounds every data column down, so the table never needs more than its box', () => {
    const date = { key: 'date', minPx: 88, needPx: 90 };
    const widths = columnWidths({ availablePx: 1001, columns: [date, data('a', 88, 90), data('b', 88, 90)], firstTakesRest: false });
    expect(Object.values(widths).every(Number.isInteger)).toBe(true);
    expect(firstOf(1001, widths)).toBeGreaterThanOrEqual(90);
  });
});

describe('columnWidths: edge cases', () => {
  it('says nothing for a box not laid out yet, so each column keeps its minimum as declared', () => {
    for (const availablePx of [Number.POSITIVE_INFINITY, 0, -10]) {
      expect(columnWidths({ availablePx, columns: [name(), data('sku', 64, 82)], firstTakesRest: true })).toEqual({});
    }
  });

  it('says nothing without columns, and gives no width to a lone first column', () => {
    expect(columnWidths({ availablePx: 800, columns: [], firstTakesRest: true })).toEqual({});
    expect(columnWidths({ availablePx: 800, columns: [name()], firstTakesRest: false })).toEqual({});
  });

  it('the same input always gives the same widths', () => {
    const input = { availablePx: 777, columns: [name(), data('a', 64, 120), data('b', 88, 95), data('c', 80, 400)], firstTakesRest: false };
    expect(columnWidths(input)).toEqual(columnWidths(input));
  });

  it('a column that lends what it has spare keeps every pixel its content needs, whatever the fractions of the lending', () => {
    // Apps › Add apps with one app found: «Disabled» needs 106px and the status column lent the rest of its 16rem to the
    // description and the apps that come with it. Lent in fractions, it came back a hair under 106, which rounds down
    // to 105, and the last letter of the word went to a line of its own.
    const columns = [name(104), data('category', 199, 199), data('summary', 320, 578), data('requires', 128, 379), data('state', 256, 106), data('switch', 64, 67)];
    const widths = columnWidths({ availablePx: 1286, columns, firstTakesRest: true });
    expect(widths.state).toBe(106);
    for (const availablePx of [1100, 1186, 1286, 1287.5, 1333, 1401]) {
      const each = columnWidths({ availablePx, columns, firstTakesRest: true });
      expect(each.state, `${availablePx}px`).toBeGreaterThanOrEqual(106);
      expect(each.switch, `${availablePx}px`).toBeGreaterThanOrEqual(67);
    }
  });

  it('never leaves the first column under its minimum at any width the minimums fit in', () => {
    const columns = [name(240), data('a', 64, 120), data('b', 88, 95), data('c', 80, 400)];
    for (const availablePx of [416, 417, 500, 640, 777, 1024, 1280, 1920]) {
      for (const firstTakesRest of [true, false]) {
        const widths = columnWidths({ availablePx, columns, firstTakesRest });
        expect(firstOf(availablePx, widths)).toBeGreaterThanOrEqual(184);
      }
    }
  });
});

describe('tightColumns: the columns whose cells do not show whole', () => {
  const shown = ['name', 'date', 'total'];

  it('the ones narrower than their widest cell, by the width the table gave them', () => {
    expect(tightColumns({ availablePx: 400, shown, widths: { date: 80, total: 120 }, needs: { name: 150, date: 98, total: 120 } })).toEqual(['date']);
  });

  it('the first one has what the others leave', () => {
    const needs = { name: 150, date: 80, total: 120 };
    expect(tightColumns({ availablePx: 350, shown, widths: { date: 80, total: 120 }, needs })).toEqual([]);
    expect(tightColumns({ availablePx: 349, shown, widths: { date: 80, total: 120 }, needs })).toEqual(['name']);
    expect(tightColumns({ availablePx: 100, shown: ['name'], widths: {}, needs })).toEqual(['name']);
  });

  it('none of a column not measured yet', () => {
    expect(tightColumns({ availablePx: 400, shown, widths: { date: 80, total: 120 }, needs: {} })).toEqual([]);
  });
});
