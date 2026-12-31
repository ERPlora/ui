import { describe, expect, it } from 'vitest';

import { betterFit, type ColumnPlacement, type FitColumn, fitColumns } from './columnFit';

// A product list: the name identifies the row; checkbox, expand arrow and row menu take 48 + 44 + 44 px.
const products: FitColumn[] = [
  { key: 'name', minWidthPx: 160 },
  { key: 'sku', priority: 6, minWidthPx: 110 },
  { key: 'category', priority: 5, minWidthPx: 130 },
  { key: 'stock', priority: 2, minWidthPx: 80 },
  { key: 'price', priority: 1, minWidthPx: 80 },
  { key: 'status', priority: 3, minWidthPx: 110 },
  { key: 'updated', minWidthPx: 120 },
  { key: 'tags', priority: 8, minWidthPx: 150 },
];
const FIXED = 136;
const ALL_KEYS = products.map((column) => column.key);

function fit(availablePx: number, choices: Record<string, ColumnPlacement> = {}, columns = products) {
  return fitColumns({ availablePx, columns, choices, fixedPx: FIXED });
}

describe('fitColumns: which columns stay in the table and which go under the row', () => {
  it('keeps every column at 1280 px and hides nothing, so the table paints no expand arrow', () => {
    expect(fit(1280)).toEqual({ shown: ALL_KEYS, hidden: [] });
  });

  it('drops the lowest priority first, one at a time, at 820 px: no priority counts as 10', () => {
    expect(fit(820)).toEqual({
      shown: ['name', 'sku', 'category', 'stock', 'price', 'status'],
      hidden: ['updated', 'tags'],
    });
  });

  it('keeps the identity and the most important column at 390 px', () => {
    expect(fit(390)).toEqual({
      shown: ['name', 'price'],
      hidden: ['sku', 'category', 'stock', 'status', 'updated', 'tags'],
    });
  });

  it('stops dropping as soon as the rest fits, counting the fixed cells', () => {
    // 160 + 110 + 130 + 80 + 80 + 110 = 670, plus 136 fixed = 806.
    expect(fit(806).hidden).toEqual(['updated', 'tags']);
    expect(fit(805).hidden).toEqual(['sku', 'updated', 'tags']);
  });

  it('on equal priority drops the rightmost column first', () => {
    const columns: FitColumn[] = [
      { key: 'name', minWidthPx: 100 },
      { key: 'a', priority: 4, minWidthPx: 100 },
      { key: 'b', priority: 4, minWidthPx: 100 },
      { key: 'c', priority: 4, minWidthPx: 100 },
    ];
    expect(fitColumns({ availablePx: 300, columns, choices: {}, fixedPx: 0 })).toEqual({
      shown: ['name', 'a', 'b'],
      hidden: ['c'],
    });
    expect(fitColumns({ availablePx: 200, columns, choices: {}, fixedPx: 0 }).shown).toEqual(['name', 'a']);
  });

  it('treats a missing priority as 10, tied with an explicit 10', () => {
    const columns: FitColumn[] = [
      { key: 'name', minWidthPx: 100 },
      { key: 'ten', priority: 10, minWidthPx: 100 },
      { key: 'plain', minWidthPx: 100 },
      { key: 'eleven', priority: 11, minWidthPx: 100 },
    ];
    expect(fitColumns({ availablePx: 300, columns, choices: {}, fixedPx: 0 }).hidden).toEqual(['eleven']);
    expect(fitColumns({ availablePx: 200, columns, choices: {}, fixedPx: 0 }).hidden).toEqual(['plain', 'eleven']);
  });

  it('never hides the first column, even with a priority that would drop it first', () => {
    const columns: FitColumn[] = [
      { key: 'name', priority: 99, minWidthPx: 200 },
      { key: 'price', priority: 1, minWidthPx: 80 },
    ];
    expect(fitColumns({ availablePx: 250, columns, choices: {}, fixedPx: 0 })).toEqual({
      shown: ['name'],
      hidden: ['price'],
    });
  });
});

describe('fitColumns: the widest word of the name', () => {
  // The name keeps 100px and its widest word asks for 180px; two data columns of 100px.
  const columns: FitColumn[] = [
    { key: 'name', minWidthPx: 100 },
    { key: 'total', priority: 1, minWidthPx: 100 },
    { key: 'status', priority: 2, minWidthPx: 100 },
  ];
  const fitWord = (availablePx: number) => fitColumns({ availablePx, columns, choices: {}, fixedPx: 0, identityWordPx: 180 });

  it('pushes a less important column out so the word stays whole', () => {
    // 100 + 100 + 100 fit in 300, but the word asks for 80px more.
    expect(fitWord(300)).toEqual({ shown: ['name', 'total'], hidden: ['status'] });
    expect(fitWord(380)).toEqual({ shown: ['name', 'total', 'status'], hidden: [] });
  });

  it('never pushes out the last column: with only that one left beside the name, the word breaks', () => {
    expect(fitWord(250)).toEqual({ shown: ['name', 'total'], hidden: ['status'] });
    expect(fitWord(200)).toEqual({ shown: ['name', 'total'], hidden: ['status'] });
  });

  it('lets the last column go only when it does not fit beside the name at all', () => {
    expect(fitWord(199)).toEqual({ shown: ['name'], hidden: ['total', 'status'] });
  });
});

describe('fitColumns: a figure that asks for more than its column’s own minimum', () => {
  // The name keeps 100px; the total declares 88px and its widest figure asks for 96px; the status, 100px.
  const columns: FitColumn[] = [
    { key: 'name', minWidthPx: 100 },
    { key: 'total', priority: 1, minWidthPx: 96, ownMinPx: 88 },
    { key: 'status', priority: 2, minWidthPx: 100 },
  ];
  const fitFigure = (availablePx: number) => fitColumns({ availablePx, columns, choices: {}, fixedPx: 0 });

  it('pushes a less important column out so the figure shows whole', () => {
    expect(fitFigure(296)).toEqual({ shown: ['name', 'total', 'status'], hidden: [] });
    expect(fitFigure(295)).toEqual({ shown: ['name', 'total'], hidden: ['status'] });
  });

  it('never pushes out the last column: beside it, the name gives up what the figure asks over the column’s minimum', () => {
    expect(fitFigure(190)).toEqual({ shown: ['name', 'total'], hidden: ['status'] });
    expect(fitFigure(188)).toEqual({ shown: ['name', 'total'], hidden: ['status'] });
  });

  it('lets the last column go only when not even its own minimum fits beside the name', () => {
    expect(fitFigure(187)).toEqual({ shown: ['name'], hidden: ['total', 'status'] });
  });
});

describe('fitColumns: what the person chose in the column chooser', () => {
  it('always puts a column marked "row" under the row, even with room to spare', () => {
    expect(fit(1280, { price: 'row' })).toEqual({
      shown: ['name', 'sku', 'category', 'stock', 'status', 'updated', 'tags'],
      hidden: ['price'],
    });
  });

  it('keeps a column marked "table" ahead of every automatic one', () => {
    expect(fit(820, { updated: 'table' })).toEqual({
      shown: ['name', 'category', 'stock', 'price', 'status', 'updated'],
      hidden: ['sku', 'tags'],
    });
  });

  it('drops a marked column only once every automatic one is gone', () => {
    // Without the automatic columns: 160 + 120 + 136 = 416.
    expect(fit(416, { updated: 'table' }).shown).toEqual(['name', 'updated']);
    // One pixel short, the marked column does not fit even alone: the most important automatic one that fits comes back.
    expect(fit(415, { updated: 'table' })).toEqual({ shown: ['name', 'price'], hidden: ['sku', 'category', 'stock', 'status', 'updated', 'tags'] });
  });

  it('never leaves only the names for a marked column that does not fit even alone beside them', () => {
    // Apps › My apps on a phone: «Status» marked asks 256px, and beside the name and the fixed cells there is room for
    // one column of 100px: the switch stays. «Category» marked fits, and takes the switch's place.
    const apps: FitColumn[] = [
      { key: 'name', minWidthPx: 150 },
      { key: 'category', priority: 4, minWidthPx: 100 },
      { key: 'state', priority: 1, minWidthPx: 256 },
      { key: 'switch', priority: 0, minWidthPx: 64 },
    ];
    const room = 150 + 100 + FIXED;
    expect(fit(room, { state: 'table' }, apps)).toEqual({ shown: ['name', 'switch'], hidden: ['category', 'state'] });
    expect(fit(room, { category: 'table' }, apps)).toEqual({ shown: ['name', 'category'], hidden: ['state', 'switch'] });
  });

  it('drops the last marked column first', () => {
    expect(fit(450, { status: 'table', tags: 'table' }).shown).toEqual(['name', 'status']);
    expect(fit(450, { tags: 'table', status: 'table' }).shown).toEqual(['name', 'tags']);
  });

  it('keeps marking order when every column is marked "table" and there is no room', () => {
    const everything = Object.fromEntries(ALL_KEYS.map((key) => [key, 'table' as const]));
    expect(fit(450, everything)).toEqual({ shown: ['name', 'sku'], hidden: ALL_KEYS.slice(2) });
    expect(fit(200, everything)).toEqual({ shown: ['name'], hidden: ALL_KEYS.slice(1) });
  });

  it('ignores a "row" mark on the identity column and marks for unknown columns', () => {
    expect(fit(1280, { name: 'row', ghost: 'table' })).toEqual({ shown: ALL_KEYS, hidden: [] });
  });
});

describe('fitColumns: a column that leaves for one that still does not fit comes back', () => {
  it('keeps a less important column that fits when the more important one does not fit even alone', () => {
    // Apps › My apps on a phone for a manager, with no switch: «Category» leaves first, then «Status», 256px, does not
    // fit beside the name either; «Category» fits there, so it stays.
    const apps: FitColumn[] = [
      { key: 'name', minWidthPx: 150 },
      { key: 'category', priority: 4, minWidthPx: 100 },
      { key: 'state', priority: 1, minWidthPx: 256 },
    ];
    expect(fit(150 + 100 + FIXED, {}, apps)).toEqual({ shown: ['name', 'category'], hidden: ['state'] });
    expect(fit(150 + 99 + FIXED, {}, apps)).toEqual({ shown: ['name'], hidden: ['category', 'state'] });
  });

  it('only when the names were left alone: beside a column that stays, a less important one never comes back', () => {
    // «c» leaves first, then «b»; «a» stays, and «c» would fit beside it, but the least important leaves first.
    const columns: FitColumn[] = [
      { key: 'name', minWidthPx: 160 },
      { key: 'a', priority: 1, minWidthPx: 200 },
      { key: 'b', priority: 2, minWidthPx: 150 },
      { key: 'c', priority: 9, minWidthPx: 50 },
    ];
    expect(fit(160 + 200 + 60 + FIXED, {}, columns)).toEqual({ shown: ['name', 'a'], hidden: ['b', 'c'] });
  });

  it('brings back the most important column first', () => {
    // 160 + 136 = 296 for the name and the fixed cells. At 406 the first marked column, «status» (110), fits; at 405 no
    // marked one does, and of «price» and «stock» (80 each, only one fits), the more important comes back.
    const marks = { status: 'table', tags: 'table', updated: 'table' } as const;
    expect(fit(406, marks).shown).toEqual(['name', 'status']);
    expect(fit(405, marks).shown).toEqual(['name', 'price']);
  });
});

describe('betterFit: which of two tables of the same columns shows more of what matters', () => {
  const input = { columns: products, choices: {} };
  const table = (...shown: string[]) => ({ shown: ['name', ...shown], hidden: ALL_KEYS.filter((key) => key !== 'name' && !shown.includes(key)) });

  it('the one with one more column beside the same ones', () => {
    expect(betterFit(table('price', 'stock'), table('price'), input)).toBe(true);
    expect(betterFit(table('price'), table('price', 'stock'), input)).toBe(false);
  });

  it('the one with the most important column where they differ, however many less important ones the other shows', () => {
    expect(betterFit(table('price'), table('tags', 'updated'), input)).toBe(true);
    expect(betterFit(table('tags', 'updated'), table('price'), input)).toBe(false);
    expect(betterFit(table('price'), table('stock'), input)).toBe(true);
    expect(betterFit(table('stock'), table('price'), input)).toBe(false);
    expect(betterFit(table('updated'), table('updated'), input)).toBe(false);
    // A column marked «In the table» matters more than any automatic one.
    expect(betterFit(table('tags'), table('price'), { columns: products, choices: { tags: 'table' } })).toBe(true);
  });
});

describe('fitColumns: edge widths and shapes', () => {
  it('keeps only the identity at zero or negative width', () => {
    for (const width of [0, -50]) {
      expect(fit(width)).toEqual({ shown: ['name'], hidden: ALL_KEYS.slice(1) });
    }
  });

  it('keeps a single column at any width, with nothing hidden', () => {
    const only: FitColumn[] = [{ key: 'name', minWidthPx: 300 }];
    for (const width of [1280, 100, 0, -1]) {
      expect(fitColumns({ availablePx: width, columns: only, choices: {}, fixedPx: FIXED })).toEqual({
        shown: ['name'],
        hidden: [],
      });
    }
  });

  it('returns two empty lists without columns', () => {
    expect(fitColumns({ availablePx: 800, columns: [], choices: {}, fixedPx: 0 })).toEqual({ shown: [], hidden: [] });
  });
});

describe('fitColumns: the shown columns never add up to more than the width', () => {
  const widths = [-100, 0, 1, 200, 296, 300, 390, 416, 450, 500, 640, 806, 820, 1024, 1076, 1280, 1920];
  const choiceSets: Record<string, ColumnPlacement>[] = [
    {},
    { price: 'row' },
    { updated: 'table' },
    { tags: 'table', status: 'table', sku: 'row' },
    Object.fromEntries(ALL_KEYS.map((key) => [key, 'table' as const])),
  ];
  const widthOf = new Map(products.map((column) => [column.key, column.minWidthPx]));

  it.each(choiceSets)('with choices %j', (choices) => {
    for (const width of widths) {
      const { shown, hidden } = fit(width, choices);
      const used = FIXED + shown.reduce((sum, key) => sum + (widthOf.get(key) ?? 0), 0);
      expect(used <= width || shown.length === 1).toBe(true);
      expect(shown[0]).toBe('name');
      expect([...shown, ...hidden].sort()).toEqual([...ALL_KEYS].sort());
      expect(shown).toEqual(ALL_KEYS.filter((key) => shown.includes(key)));
      expect(hidden).toEqual(ALL_KEYS.filter((key) => hidden.includes(key)));
    }
  });
});
