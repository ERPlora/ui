import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';

import type { ColumnPlacement } from './columnFit';
import type { DataTableColumn } from './types';
import { useColumnChoice } from './useColumnChoice';

type Choice = Record<string, ColumnPlacement>;

const COLUMNS: DataTableColumn<object>[] = [
  { key: 'name', label: 'Name' },
  { key: 'sku', label: 'SKU' },
  { key: 'price', label: 'Price' },
  { key: 'notes', label: 'Notes', hidden: true },
  { key: 'tax', label: 'Tax', hidden: true },
];

function setup(given: () => Choice | undefined = () => undefined, columns = COLUMNS) {
  const tell = vi.fn();
  const choice = effectScope().run(() => useColumnChoice({ columns: () => columns, given, tell }))!;
  return { ...choice, tell };
}

describe('useColumnChoice: where the person put each column', () => {
  it('starts automatic: only the columns marked `hidden` go under the row', () => {
    const { choice, placements, automatic } = setup();
    expect(choice.value).toEqual({});
    expect(automatic.value).toBe(true);
    expect(placements.value).toEqual({ notes: 'row', tax: 'row' });
  });

  it('a column the person places is told to the parent and is no longer automatic', () => {
    const { choice, place, automatic, tell } = setup();
    place('sku', 'row');
    expect(choice.value).toEqual({ sku: 'row' });
    expect(tell).toHaveBeenLastCalledWith({ sku: 'row' });
    expect(automatic.value).toBe(false);
  });

  it('keeps the order of the person’s marks, the latest last, also when a column is marked again', () => {
    const { choice, place } = setup();
    place('price', 'table');
    place('sku', 'table');
    place('price', 'table');
    expect(Object.keys(choice.value)).toEqual(['sku', 'price']);
  });

  it('a `hidden` column the person puts in the table leaves the row, and comes after the defaults', () => {
    const { placements, place } = setup();
    place('notes', 'table');
    expect(placements.value).toEqual({ tax: 'row', notes: 'table' });
    expect(Object.keys(placements.value)).toEqual(['tax', 'notes']);
  });

  it('«Automatic» drops every choice', () => {
    const { choice, place, reset, automatic, tell } = setup();
    place('sku', 'row');
    reset();
    expect(choice.value).toEqual({});
    expect(automatic.value).toBe(true);
    expect(tell).toHaveBeenLastCalledWith({});
  });

  it('the first column names the row and is never placed', () => {
    const { choice, place, tell } = setup();
    place('name', 'row');
    expect(choice.value).toEqual({});
    expect(tell).not.toHaveBeenCalled();
  });

  it('follows the parent’s choice and ignores a key no column has', async () => {
    const given = ref<Choice | undefined>({ price: 'row', gone: 'table' });
    const { placements } = setup(() => given.value);
    expect(placements.value).toEqual({ notes: 'row', tax: 'row', price: 'row' });
    given.value = { tax: 'table' };
    await nextTick();
    expect(placements.value).toEqual({ notes: 'row', tax: 'table' });
  });
});
