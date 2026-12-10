import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { scopedRule } from './__tests__/scoped-rule';
import Part from './DataTableChildRow.vue';
import source from './DataTableChildRow.vue?raw';
import type { DataTableColumn } from './types';

type App = { id: string; name: string; sku: string; on: boolean };
const row: App = { id: '7', name: 'Mug', sku: 'MUG-7', on: true };
const HIDDEN: DataTableColumn<App>[] = [
  { key: 'sku', label: 'SKU' },
  { key: 'on', label: 'Active', toggle: { checked: (r) => r.on, label: () => 'Turn off' }, format: () => '' },
];

function mountChild(props: Record<string, unknown> = {}, slots: Record<string, string> = {}, locale: 'en' | 'es' = 'en') {
  return mount(Part as Component, {
    props: { row, rowId: '7', hidden: HIDDEN, span: 4, id: 'items-7-detail', title: 'Mug', testid: 'items', ...props },
    slots,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('DataTableChildRow: the opened row, with what did not fit', () => {
  it('one cell across the whole table, with the id the arrow controls and the hooks of the row', () => {
    const tr = mountChild().find('tr');
    expect(tr.attributes()).toMatchObject({ id: 'items-7-detail', 'data-testid': 'items-row-detail', 'data-id': '7' });
    expect(tr.findAll('td')).toHaveLength(1);
    expect(tr.find('td').attributes('colspan')).toBe('4');
  });

  it('a label and its value for each hidden column, in their order, named for the row', () => {
    const wrapper = mountChild();
    expect(wrapper.findAll('dt').map((dt) => dt.text())).toEqual(['SKU', 'Active']);
    expect(wrapper.findAll('dd')[0].text()).toBe('MUG-7');
    expect(wrapper.find('dl').attributes('aria-label')).toBe('Hidden fields: Mug');
    expect(mountChild({}, {}, 'es').find('dl').attributes('aria-label')).toBe('Campos ocultos: Mug');
  });

  it('a column’s own slot is told it is painted under the row', () => {
    const wrapper = mountChild(
      { hidden: [{ key: 'sku', label: 'SKU', cell: 'sku' }] },
      { sku: '<template #sku="{ value, detail }"><b class="own">{{ value }} {{ detail }}</b></template>' },
    );
    expect(wrapper.find('.own').text()).toBe('MUG-7 true');
  });

  it('every value ends where the others do, a text and what a flex box lays out on several lines (labels, pills)', () => {
    const value = scopedRule(source, '.data-table__field dd');
    expect(value).toContain('text-align: right;');
    expect(value).toContain('--data-table-justify: flex-end;');
  });

  it('a text shows whole, and a switch still flips its row', () => {
    const wrapper = mountChild();
    expect(wrapper.find('.data-table__text').classes()).toContain('data-table__text--unfolded');
    wrapper.find('ion-toggle').element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    expect(wrapper.emitted('toggle')).toEqual([[{ column: 'on', row, checked: false }]]);
  });
});
