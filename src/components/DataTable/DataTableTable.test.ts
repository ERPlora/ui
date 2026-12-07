import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { ionIconSrc } from '../../shell/icons';
import Part from './DataTableTable.vue';
import { DATA_TABLE_ICONS } from './model';
import type { DataTableActionCell, DataTableColumn } from './types';

type Item = { id: string; name: string; sku: string; price: string };
const ITEMS: Item[] = [
  { id: '1', name: 'Mug', sku: 'MUG', price: '5,00 €' },
  { id: '2', name: 'Plate', sku: 'PLT', price: '9,00 €' },
];
const NAME: DataTableColumn<Item> = { key: 'name', label: 'Name' };
const SKU: DataTableColumn<Item> = { key: 'sku', label: 'SKU', minWidth: '6rem' };
const PRICE: DataTableColumn<Item> = { key: 'price', label: 'Price', align: 'right' };

const sorting = {
  isSortable: (column: DataTableColumn<Item>) => column.key !== 'price',
  isSorted: (column: DataTableColumn<Item>) => column.key === 'name',
  caretIcon: () => DATA_TABLE_ICONS.sortAsc,
  ariaSort: (column: DataTableColumn<Item>) => (column.key === 'name' ? ('ascending' as const) : undefined),
};
const noActions = (): DataTableActionCell<Item> => ({ items: [], menu: [] });

function mountTable(props: Record<string, unknown> = {}) {
  return mount(Part as Component, {
    props: {
      visible: ITEMS,
      rows: ITEMS,
      shown: [NAME, SKU, PRICE],
      hidden: [],
      sorting,
      keyOf: (row: Item) => row.id,
      rowId: (row: Item) => row.id,
      titleOf: (row: Item) => row.name,
      rowActions: noActions,
      expanded: null,
      caption: 'Products',
      testid: 'items',
      ...props,
    },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('DataTableTable: the records as a real table', () => {
  it('a table named by its caption, a header per column in the table and a row per record', () => {
    const wrapper = mountTable();
    expect(wrapper.find('table caption').text()).toBe('Products');
    expect(wrapper.findAll('thead th[scope="col"]').map((th) => th.text())).toEqual(['Name', 'SKU', 'Price']);
    expect(wrapper.findAll('tbody > tr').map((tr) => tr.find('th[scope="row"]').text())).toEqual(['Mug', 'Plate']);
  });

  it('each column takes its minimum width and the first one whatever the others leave', () => {
    const cols = mountTable().findAll('colgroup col');
    expect(cols.map((col) => (col.element as HTMLElement).style.width)).toEqual(['', '6rem', '5.5rem']);
  });

  it('a column takes the width measured for its content once there is one, the others their minimum', () => {
    const cols = mountTable({ widths: { sku: 112 } }).findAll('colgroup col');
    expect(cols.map((col) => (col.element as HTMLElement).style.width)).toEqual(['', '112px', '5.5rem']);
  });

  it('names each column’s header and cells by its key, which is how their content is measured', () => {
    const wrapper = mountTable({ hidden: [PRICE], shown: [NAME, SKU], hasActions: true });
    expect(wrapper.findAll('thead th[data-column]').map((th) => th.attributes('data-column'))).toEqual(['name', 'sku']);
    const firstRow = wrapper.find('tbody > tr');
    expect(firstRow.findAll('[data-column]').map((cell) => cell.attributes('data-column'))).toEqual(['name', 'sku']);
  });

  it('the first column’s header is marked as its cells are, so both keep the same side padding', () => {
    const wrapper = mountTable({ selectable: true });
    expect(wrapper.findAll('thead th.data-table__cell--identity').map((th) => th.attributes('data-column'))).toEqual(['name']);
  });

  it('a sortable header is a button that sorts its column; the sorted one says how', async () => {
    const wrapper = mountTable();
    const [name, , price] = wrapper.findAll('thead th');
    expect(name.attributes('aria-sort')).toBe('ascending');
    expect(price.find('button').exists()).toBe(false);
    await name.find('button').trigger('click');
    expect(wrapper.emitted('sort')).toEqual([[NAME]]);
  });

  it('every sortable header carries its sort indicator, the sorted one its direction; one that does not sort, none', () => {
    const caretIcon = (column: DataTableColumn<Item>) => (column.key === 'name' ? DATA_TABLE_ICONS.sortDesc : DATA_TABLE_ICONS.sortNone);
    const [name, sku, price] = mountTable({ sorting: { ...sorting, caretIcon } }).findAll('thead th');
    const caret = (th: typeof name) => th.find('.data-table__sort > .data-table__caret');
    const iconOf = (th: typeof name) => (caret(th).find('ion-icon').element as HTMLElement & { icon?: string }).icon;
    expect([iconOf(name), caret(name).classes('data-table__caret--active')]).toEqual([ionIconSrc(DATA_TABLE_ICONS.sortDesc), true]);
    expect([iconOf(sku), caret(sku).classes('data-table__caret--active')]).toEqual([ionIconSrc(DATA_TABLE_ICONS.sortNone), false]);
    expect(caret(sku).find('ion-icon').attributes('aria-hidden')).toBe('true');
    expect(price.find('.data-table__caret').exists()).toBe(false);
  });

  it('with columns under the rows, «+N» in the head opens the column chooser, and each row gets its arrow', async () => {
    const wrapper = mountTable({ shown: [NAME, SKU], hidden: [PRICE], columnPicker: true });
    const more = wrapper.find('[data-testid="items-more-columns"]');
    expect(more.text()).toBe('+1');
    expect(more.attributes()).toMatchObject({ 'aria-label': '1 more column. Open the column chooser', title: '1 more column' });
    await more.trigger('click');
    expect(wrapper.emitted('columns')).toHaveLength(1);
    expect(wrapper.findAll('tbody .data-table__expand')).toHaveLength(2);
    expect(wrapper.findAll('colgroup col')).toHaveLength(3);
  });

  it('the opened row has its child right under it, with only what is under the rows, across every cell', async () => {
    const wrapper = mountTable({ shown: [NAME, SKU], hidden: [PRICE], expanded: '1', selectable: true, hasActions: true, actionsPx: 52 });
    const rows = wrapper.findAll('tbody > tr');
    expect(rows.map((tr) => tr.classes('data-table__child'))).toEqual([false, true, false]);
    const arrow = rows[0].find('.data-table__expand');
    expect(arrow.attributes('aria-expanded')).toBe('true');
    expect(rows[1].attributes('id')).toBe(arrow.attributes('aria-controls'));
    expect(rows[1].find('td').attributes('colspan')).toBe('5');
    expect(rows[1].findAll('dt').map((dt) => dt.text())).toEqual(['Price']);
    await wrapper.findAll('tbody .data-table__expand')[1].trigger('click');
    expect(wrapper.emitted('expand')).toEqual([['2']]);
  });

  it('everything in the table: no «+N», no arrow and no child row, even for a row marked open', () => {
    const wrapper = mountTable({ expanded: '1' });
    expect(wrapper.find('[data-testid="items-more-columns"]').exists()).toBe(false);
    expect(wrapper.find('.data-table__expand').exists()).toBe(false);
    expect(wrapper.find('.data-table__child').exists()).toBe(false);
  });

  it('without the column chooser, «+N» still counts what is under the rows', () => {
    const head = mountTable({ shown: [NAME], hidden: [SKU, PRICE], columnPicker: false }).find('thead .data-table__cell--expand');
    expect(head.find('button, ion-button').exists()).toBe(false);
    expect(head.text()).toContain('+2');
  });

  it('a checkbox in the head selects every row on screen; the actions column is named but not painted', async () => {
    const wrapper = mountTable({ selectable: true, hasActions: true, actionsPx: 100 });
    await wrapper.find('thead ion-checkbox').trigger('ionChange');
    expect(wrapper.emitted('selectAll')).toHaveLength(1);
    expect(wrapper.find('thead .data-table__cell--actions .data-table__sr-only').text()).toBe('Actions');
    expect((wrapper.findAll('colgroup col').at(-1)?.element as HTMLElement).style.width).toBe('100px');
  });
});
