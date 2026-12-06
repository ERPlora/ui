import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref } from 'vue';

import type { ColumnPlacement } from './columnFit';
import type { DataTableColumn } from './types';
import { EXPAND_CELL_PX, useColumnFit } from './useColumnFit';
import { mockResizeObserver } from '../../testing/dataTableLayout';

// Every data column is 5rem (80px at 16px), the identity 8rem (128px), and the fixed cells 52px.
const COLUMNS: DataTableColumn<object>[] = [
  { key: 'name', label: 'Name', minWidth: '8rem' },
  { key: 'sku', label: 'SKU', minWidth: '5rem', priority: 1 },
  { key: 'price', label: 'Price', minWidth: '5rem', priority: 2 },
  { key: 'notes', label: 'Notes', minWidth: '5rem', priority: 3 },
];
const ALL = 128 + 3 * 80 + 52;

let width = 0;
let observers: { fire: () => void };

const Host = defineComponent({
  props: {
    columns: { type: Array as PropType<DataTableColumn<object>[]>, default: () => COLUMNS },
    placements: { type: Object as PropType<Record<string, ColumnPlacement>>, default: () => ({}) },
    fixed: { type: Number, default: 52 },
  },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const { fit } = useColumnFit({
      box: () => box.value,
      columns: () => props.columns,
      placements: () => props.placements,
      fixedPx: () => props.fixed,
    });
    return () => h('div', { ref: box, 'data-fit': JSON.stringify(fit.value) });
  },
});

/** Mounts the host and lets it measure its box, as it does once the box is on the page. */
async function mounted(props: Record<string, unknown> = {}): Promise<ReturnType<typeof mount>> {
  const wrapper = mount(Host, { props });
  await nextTick();
  await nextTick();
  return wrapper;
}

function fitOf(wrapper: ReturnType<typeof mount>): { shown: string[]; hidden: string[] } {
  return JSON.parse(wrapper.attributes('data-fit') ?? '{}');
}

async function resize(to: number): Promise<void> {
  width = to;
  observers.fire();
  await nextTick();
  await nextTick();
}

describe('useColumnFit: which columns fit the box the rows have', () => {
  beforeEach(() => {
    width = 0;
    observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.documentElement.style.fontSize = '';
  });

  it('a box not laid out yet (0 px wide) hides nothing on its own', async () => {
    const wrapper = await mounted();
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku', 'price', 'notes'], hidden: [] });
  });

  it('still puts under the row what the person or a `hidden` column placed there', async () => {
    const wrapper = await mounted({ placements: { price: 'row' } });
    expect(fitOf(wrapper).hidden).toEqual(['price']);
  });

  it('measures the box as it mounts', async () => {
    width = ALL - 1;
    expect(fitOf(await mounted()).hidden).toEqual(['notes']);
  });

  it('keeps every column while they all fit', async () => {
    width = ALL;
    expect(fitOf(await mounted()).hidden).toEqual([]);
  });

  it('gives up the column with the highest priority number first, one at a time, as the box narrows', async () => {
    width = ALL;
    const wrapper = await mounted();
    await resize(ALL - 1);
    expect(fitOf(wrapper).hidden).toEqual(['notes']);
    await resize(128 + 80 + 52 + EXPAND_CELL_PX);
    expect(fitOf(wrapper).hidden).toEqual(['price', 'notes']);
    await resize(ALL);
    expect(fitOf(wrapper).hidden).toEqual([]);
  });

  it('counts the expand arrow’s cell only once something goes under the row', async () => {
    width = ALL;
    const wrapper = await mounted();
    // Without the arrow one column fewer fits exactly; with it, another one has to go.
    await resize(ALL - 80);
    expect(fitOf(wrapper).hidden).toEqual(['price', 'notes']);
  });

  it('reads rem by the page’s root font size, so a larger interface size gives up columns sooner', async () => {
    width = ALL;
    const wrapper = await mounted();
    document.documentElement.style.fontSize = '20px';
    await resize(ALL);
    expect(fitOf(wrapper).hidden.length).toBeGreaterThan(0);
  });

  it('takes the fixed cells into account', async () => {
    width = ALL;
    const wrapper = await mounted({ fixed: 52 + 44 });
    expect(fitOf(wrapper).hidden).toEqual(['price', 'notes']);
    await wrapper.setProps({ fixed: 52 });
    expect(fitOf(wrapper).hidden).toEqual([]);
  });
});
