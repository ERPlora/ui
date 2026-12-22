import { describe, expect, it } from 'vitest';

import { cellMinWidth, identityMinWidthPx, isFigure, isPlainText, keepsTextWhole, lengthPx, minWidthPx, stopsRowOpen } from './cellTypes';
import type { DataTableCellType } from './types';

describe('cellMinWidth: the narrowest a column goes', () => {
  it('is the column’s own minWidth when it says one', () => {
    expect(cellMinWidth({ key: 'sku', label: 'SKU', minWidth: '7rem' }, false)).toBe('7rem');
    expect(cellMinWidth({ key: 'name', label: 'Name', minWidth: '12rem' }, true)).toBe('12rem');
  });

  it('a text column falls back to the text default, also without a cellType', () => {
    const text = cellMinWidth({ key: 'sku', label: 'SKU', cellType: 'text' }, false);
    expect(cellMinWidth({ key: 'sku', label: 'SKU' }, false)).toBe(text);
    expect(lengthPx(text, 16)).toBeGreaterThan(0);
  });

  it('an actions column is narrower than a text one by default', () => {
    const actions = lengthPx(cellMinWidth({ key: 'go', label: 'Go', cellType: 'actions' }, false), 16) ?? 0;
    const text = lengthPx(cellMinWidth({ key: 'sku', label: 'SKU' }, false), 16) ?? 0;
    expect(actions).toBeGreaterThanOrEqual(44);
    expect(actions).toBeLessThan(text);
  });

  it('a figure, a day and some labels each keep room for what never leaves: the figure, the short day, a label and «+N»', () => {
    const px = (cellType: DataTableCellType) => lengthPx(cellMinWidth({ key: 'x', label: 'X', cellType }, false), 16) ?? 0;
    expect([px('amount'), px('date'), px('tags')]).toEqual([88, 80, 128]);
  });

  it('the identity column keeps more room than a text column for its name', () => {
    const identity = lengthPx(cellMinWidth({ key: 'name', label: 'Name' }, true), 16) ?? 0;
    const text = lengthPx(cellMinWidth({ key: 'sku', label: 'SKU' }, false), 16) ?? 0;
    expect(identity).toBeGreaterThan(text);
  });
});

describe('lengthPx: a CSS length in pixels', () => {
  it('reads rem by the root font size and px as written', () => {
    expect(lengthPx('5.5rem', 16)).toBe(88);
    expect(lengthPx('5.5rem', 20)).toBe(110);
    expect(lengthPx('120px', 16)).toBe(120);
    expect(lengthPx(' 2rem ', 10)).toBe(20);
  });

  it('gives nothing for a length it cannot read on its own', () => {
    expect(lengthPx('12ch', 16)).toBeUndefined();
    expect(lengthPx('calc(1rem + 4px)', 16)).toBeUndefined();
    expect(lengthPx('', 16)).toBeUndefined();
    expect(lengthPx('-3rem', 16)).toBeUndefined();
  });
});

describe('minWidthPx: the narrowest a column goes, in pixels', () => {
  it('reads the column’s own length by the root font size', () => {
    expect(minWidthPx({ key: 'sku', label: 'SKU', minWidth: '5rem' }, false, 20)).toBe(100);
  });

  it('falls back to the default of its type when its own length cannot be read', () => {
    const fallback = minWidthPx({ key: 'sku', label: 'SKU' }, false, 16);
    expect(minWidthPx({ key: 'sku', label: 'SKU', minWidth: '12ch' }, false, 16)).toBe(fallback);
    expect(minWidthPx({ key: 'name', label: 'Name', minWidth: '12ch' }, true, 16)).toBe(minWidthPx({ key: 'name', label: 'Name' }, true, 16));
  });
});

describe('identityMinWidthPx: the room the first column keeps for the record’s name', () => {
  const name = { key: 'name', label: 'Name' };
  const withIcon = { ...name, identity: { icon: () => 'ion:person-outline' } };

  it('8rem on a desk and 6rem on a phone, where the name gives more of its room before a data column leaves', () => {
    expect(identityMinWidthPx(name, false, 16)).toBe(128);
    expect(identityMinWidthPx(name, true, 16)).toBe(96);
    expect(identityMinWidthPx(name, true, 20)).toBe(120);
  });

  it('adds the identity’s 44px icon tile and the 0.75rem after it, so the name keeps its room beside the icon', () => {
    expect(identityMinWidthPx(withIcon, false, 16)).toBe(128 + 44 + 12);
    expect(identityMinWidthPx(withIcon, true, 16)).toBe(96 + 44 + 12);
  });

  it('counts a picture as it counts the icon: the thumbnail takes the same tile', () => {
    const withImage = { ...name, identity: { icon: () => undefined, image: () => '/coffee.webp' } };
    expect(identityMinWidthPx(withImage, false, 16)).toBe(identityMinWidthPx(withIcon, false, 16));
    expect(identityMinWidthPx(withImage, true, 16)).toBe(identityMinWidthPx(withIcon, true, 16));
  });

  it('a column that says its own minWidth keeps it, icon or not, on any screen', () => {
    expect(identityMinWidthPx({ ...withIcon, minWidth: '10rem' }, true, 16)).toBe(160);
    expect(identityMinWidthPx({ ...name, minWidth: '10rem' }, false, 16)).toBe(160);
  });
});

describe('keepsTextWhole: a column whose text is never cut', () => {
  it('a figure, in a column aligned to the right, and a day with its time', () => {
    expect(keepsTextWhole({ key: 'total', label: 'Total', align: 'right' })).toBe(true);
    expect(keepsTextWhole({ key: 'booked_at', label: 'Booked', cellType: 'dateTime' })).toBe(true);
  });

  it('a plain text, which a tablet could not read cut by «…»: it shows whole or goes under the row', () => {
    expect(keepsTextWhole({ key: 'table', label: 'Table' })).toBe(true);
    expect(keepsTextWhole({ key: 'table', label: 'Table', cellType: 'text' })).toBe(true);
  });

  it('not a day alone, which goes in figures where the long one does not fit, nor what lays out its own content', () => {
    expect(keepsTextWhole({ key: 'day', label: 'Day', cellType: 'date' })).toBe(false);
    expect(keepsTextWhole({ key: 'status', label: 'Status', cell: 'status' })).toBe(false);
    expect(keepsTextWhole({ key: 'labels', label: 'Labels', cellType: 'tags' })).toBe(false);
    expect(keepsTextWhole({ key: 'active', label: 'Active', toggle: { checked: () => true, label: () => 'Active' } })).toBe(false);
  });
});

describe('isFigure: a short text that beside the name keeps its place', () => {
  it('a figure, in a column aligned to the right, and a day with its time', () => {
    expect(isFigure({ key: 'total', label: 'Total', align: 'right' })).toBe(true);
    expect(isFigure({ key: 'booked_at', label: 'Booked', cellType: 'dateTime' })).toBe(true);
  });

  it('not a text, which may be as long as a sentence', () => {
    expect(isFigure({ key: 'table', label: 'Table' })).toBe(false);
  });
});

describe('isPlainText: a column that paints its value as one line of text', () => {
  it('a text column with no slot, tags or switch of its own', () => {
    expect(isPlainText({ key: 'table', label: 'Table' })).toBe(true);
    expect(isPlainText({ key: 'table', label: 'Table', align: 'center' })).toBe(true);
  });

  it('not a figure, a slot, tags, a switch or the identity', () => {
    expect(isPlainText({ key: 'total', label: 'Total', align: 'right' })).toBe(false);
    expect(isPlainText({ key: 'total', label: 'Total', cellType: 'amount' })).toBe(false);
    expect(isPlainText({ key: 'status', label: 'Status', cell: 'status' })).toBe(false);
    expect(isPlainText({ key: 'labels', label: 'Labels', cellType: 'tags' })).toBe(false);
    expect(isPlainText({ key: 'active', label: 'Active', toggle: { checked: () => true, label: () => 'Active' } })).toBe(false);
    expect(isPlainText({ key: 'name', label: 'Name', identity: {} })).toBe(false);
  });
});

describe('stopsRowOpen: a tap in the cell stays in the cell', () => {
  it('for an actions cell', () => {
    expect(stopsRowOpen({ key: 'go', label: 'Go', cellType: 'actions' })).toBe(true);
  });

  it('not for a text cell', () => {
    expect(stopsRowOpen({ key: 'name', label: 'Name' })).toBe(false);
    expect(stopsRowOpen({ key: 'name', label: 'Name', cellType: 'text' })).toBe(false);
  });
});
