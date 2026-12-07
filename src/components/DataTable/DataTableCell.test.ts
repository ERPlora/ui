import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component } from 'vue';

import Part from './DataTableCell.vue';
import type { DataTableColumn } from './types';

type App = { id: string; name: string; on: boolean; total: number };
const row: App = { id: '1', name: 'Invoicing', on: true, total: 10 };

function mountCell(column: DataTableColumn<App>, props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  return mount(Part as Component, { props: { column, row, ...props }, slots, attachTo: document.body });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('DataTableCell: what one column paints for one row', () => {
  it('the text the column formats, with the same text as its title', () => {
    const cell = mountCell({ key: 'total', label: 'Total', format: (value) => `${String(value)},00 €` });
    const text = cell.find('.data-table__text');
    expect([text.text(), text.attributes('title')]).toEqual(['10,00 €', '10,00 €']);
  });

  it('a column with its own slot paints it with the row, the value, the column and where it is painted', () => {
    const column: DataTableColumn<App> = { key: 'name', label: 'App', cell: 'name' };
    const slots = { name: '<template #name="{ row, value, column, detail }"><b class="own">{{ row.id }} {{ value }} {{ column.key }} {{ detail }}</b></template>' };
    expect(mountCell(column, {}, slots).find('.own').text()).toBe('1 Invoicing name false');
    expect(mountCell(column, { detail: true }, slots).find('.own').text()).toBe('1 Invoicing name true');
  });

  it('an identity column names the record with its icon and its second line', () => {
    const cell = mountCell({ key: 'name', label: 'App', identity: { icon: () => 'ion:person-outline', subtitle: (r) => `#${r.id}`, testid: 'app-id' } });
    expect(cell.find('.data-table__identity-title').text()).toBe('Invoicing');
    expect(cell.find('[data-testid="app-id"]').text()).toBe('#1');
  });

  it('an identity column with an image paints the row’s picture, or the icon tile when the row has none', () => {
    const column: DataTableColumn<App> = {
      key: 'name',
      label: 'App',
      identity: { icon: () => 'ion:apps-outline', image: (r) => (r.id === '1' ? '/apps/invoicing.webp' : null) },
    };
    expect(mountCell(column).find('img.data-table__identity-icon').attributes('src')).toBe('/apps/invoicing.webp');
    const withoutPicture = mountCell(column, { row: { ...row, id: '2' } });
    expect(withoutPicture.find('img').exists()).toBe(false);
    expect(withoutPicture.find('.data-table__identity-icon').classes()).toContain('ep-icon-tile');
  });

  it('an identity column without an image paints its icon tile, as always', () => {
    const cell = mountCell({ key: 'name', label: 'App', identity: { icon: () => 'ion:person-outline' } });
    expect(cell.find('img').exists()).toBe(false);
    expect(cell.find('.data-table__identity-icon').classes()).toContain('ep-icon-tile');
  });

  it('a switch tells which row and column it flipped, and its note says why it cannot', async () => {
    const cell = mountCell({
      key: 'on',
      label: 'On',
      toggle: { checked: (r) => r.on, label: (r) => `Turn ${r.name} off`, note: () => 'Needs Sales', noteTone: () => 'danger' },
    });
    cell.find('ion-toggle').element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    expect(cell.emitted('toggle')).toEqual([[{ column: 'on', row, checked: false }]]);
    expect(cell.find('.data-table__cell-note--danger').text()).toBe('Needs Sales');
  });

  it('a text cut in the row shows whole once unfolded, and always under the opened row', () => {
    const column: DataTableColumn<App> = { key: 'name', label: 'App' };
    expect(mountCell(column).find('.data-table__text--unfolded').exists()).toBe(false);
    expect(mountCell(column, { unfolded: true }).find('.data-table__text--unfolded').exists()).toBe(true);
    expect(mountCell(column, { detail: true }).find('.data-table__text--unfolded').exists()).toBe(true);
  });

  it('hands over a touch and a tap on its text, so the row can unfold it', async () => {
    const cell = mountCell({ key: 'name', label: 'App' });
    const text = cell.find('.data-table__text');
    text.element.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
    await text.trigger('click');
    expect([cell.emitted('textPointerdown')?.length, cell.emitted('textClick')?.length]).toEqual([1, 1]);
  });
});
