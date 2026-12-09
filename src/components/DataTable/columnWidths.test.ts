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
