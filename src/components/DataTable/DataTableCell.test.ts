import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component } from 'vue';

import { scopedRule } from './__tests__/scoped-rule';
import Part from './DataTableCell.vue';
import source from './DataTableCell.vue?raw';
import type { DataTableColumn } from './types';

type App = { id: string; name: string; on: boolean; total: number; since: string | null; needs: string[] };
const row: App = { id: '1', name: 'Invoicing', on: true, total: 10, since: '2026-11-30', needs: ['Sales', 'Taxes'] };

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

  it('an identity column of people paints each one’s avatar, with no icon to choose', () => {
    const cell = mountCell({ key: 'name', label: 'Person', identity: { person: true, subtitle: () => 'You' } });
    expect([cell.find('.user-avatar').text(), cell.find('.data-table__identity-title').text()]).toEqual(['I', 'Invoicing']);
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

  it('a `tags` column paints each label of the row, whole under the opened row, with them all as its title', () => {
    const column: DataTableColumn<App> = { key: 'needs', label: 'Needs', cellType: 'tags', tags: (r) => r.needs };
    const cell = mountCell(column);
    expect(cell.findAll('.data-table__tag').map((tag) => tag.text())).toEqual(['Sales', 'Taxes']);
    expect(cell.find('.data-table__tags').attributes('title')).toBe('Sales, Taxes');
    expect(mountCell(column, { detail: true }).find('.data-table__tags--whole').exists()).toBe(true);
    expect(mountCell(column, { unfolded: true }).find('.data-table__tags--whole').exists()).toBe(true);
  });

  it('a `tags` column of a row without labels paints its text', () => {
    const none = { ...row, needs: [] };
    const cell = mountCell({ key: 'needs', label: 'Needs', cellType: 'tags', tags: (r) => r.needs, format: () => '—' }, { row: none });
    expect([cell.find('.data-table__tags').exists(), cell.find('.data-table__text').text()]).toEqual([false, '—']);
  });

  it('an `amount` column paints the figure and, under it, its second one, which leaves first in a tight column', () => {
    const column: DataTableColumn<App> = {
      key: 'total',
      label: 'Total',
      cellType: 'amount',
      format: (value) => `${String(value)},00 €`,
      secondary: () => 'Refunded 4,00 €',
    };
    const gone = (props: Record<string, unknown>) => mountCell(column, props).find('.data-table__secondary').classes('data-table__gave-way');
    expect(mountCell(column).find('.data-table__figure').text(), 'the figure and its second one are two texts').toBe('10,00 €');
    expect(mountCell(column).find('.data-table__secondary').text()).toBe('Refunded 4,00 €');
    expect(mountCell(column).find('.data-table__text').attributes('title')).toBe('10,00 € · Refunded 4,00 €');
    expect([gone({}), gone({ tight: true }), gone({ tight: true, detail: true }), gone({ tight: true, unfolded: true })]).toEqual([false, true, false, false]);
  });

  it('an `amount` column of a row with nothing to add paints the figure alone', () => {
    const cell = mountCell({ key: 'total', label: 'Total', cellType: 'amount', secondary: () => null });
    expect([cell.find('.data-table__text').text(), cell.find('.data-table__secondary').exists()]).toEqual(['10', false]);
  });

  it('a `date` column writes the day in the person’s language: long, and in figures in a tight column', () => {
    document.documentElement.lang = 'es';
    const column: DataTableColumn<App> = { key: 'since', label: 'Since', cellType: 'date' };
    const long = mountCell(column).find('.data-table__text');
    expect([long.text(), long.attributes('title')]).toEqual(['30 nov 2026', '30 nov 2026']);
    const tight = mountCell(column, { tight: true });
    expect(tight.find('.data-table__gave-way').text()).toBe('30 nov 2026');
    expect(tight.find('.data-table__short').text()).toBe('30/11/26');
    expect(tight.find('.data-table__short').attributes('aria-hidden'), 'a screen reader hears the long one').toBe('true');
    expect(mountCell(column, { tight: true, detail: true }).find('.data-table__short').exists()).toBe(false);
    document.documentElement.lang = '';
  });

  it('a `date` column of a row without a day paints what the column says, also when it is tight', () => {
    const none = { ...row, since: null };
    const cell = mountCell({ key: 'since', label: 'Since', cellType: 'date', format: () => '—' }, { row: none, tight: true });
    expect([cell.find('.data-table__text').text(), cell.find('.data-table__short').exists()]).toEqual(['—', false]);
  });

  it('what gave way leaves the screen but not the page: a screen reader reads it and the table measures the column with it', () => {
    expect(scopedRule(source, '.data-table__cell-content :deep(.data-table__gave-way)')).toBe('position: absolute; inset-inline-start: 0; clip-path: inset(50%);');
    expect(scopedRule(source, '[data-measuring] .data-table__cell-content :deep(.data-table__gave-way)')).toBe('position: static; clip-path: none;');
    expect(scopedRule(source, '[data-measuring] .data-table__short')).toBe('display: none;');
    expect(scopedRule(source, '.data-table__text')).toContain('position: relative;');
  });

  it('hands over a touch and a tap on its text, so the row can unfold it', async () => {
    const cell = mountCell({ key: 'name', label: 'App' });
    const text = cell.find('.data-table__text');
    text.element.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
    await text.trigger('click');
    expect([cell.emitted('textPointerdown')?.length, cell.emitted('textClick')?.length]).toEqual([1, 1]);
  });

  it('hands over a touch and a tap on its labels, so the row can unfold them', async () => {
    const cell = mountCell({ key: 'needs', label: 'Needs', cellType: 'tags', tags: (r) => r.needs });
    const tags = cell.find('.data-table__tags');
    tags.element.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
    await tags.trigger('click');
    expect([cell.emitted('textPointerdown')?.length, cell.emitted('textClick')?.length]).toEqual([1, 1]);
  });

  const codes = (cell: ReturnType<typeof mountCell>, inside = '.data-table__text') => cell.findAll(`${inside} .ep-text-whole`).map((piece) => piece.text());

  it('keeps the number of a document whole, and reads as the column formats it', () => {
    const column: DataTableColumn<App> = { key: 'name', label: 'Reference', format: () => 'P-2026-0001 · FACT-2026-000004' };
    for (const props of [{}, { unfolded: true }, { detail: true }]) {
      const cell = mountCell(column, props);
      expect(cell.find('.data-table__text').element.textContent).toBe('P-2026-0001 · FACT-2026-000004');
      expect(codes(cell)).toEqual(['P-2026-0001', 'FACT-2026-000004']);
    }
  });

  it('a code is a box of its own only where the text wraps: cut by «…» or while the table measures, it is plain text', () => {
    expect(scopedRule(source, '.data-table__text :deep(.ep-text-whole)')).toContain('display: inline;');
    expect(scopedRule(source, '.data-table__text--unfolded :deep(.ep-text-whole)')).toContain('display: inline-block;');
    expect(scopedRule(source, '[data-measuring] .data-table__cell-content :deep(.ep-text-whole)')).toContain('display: inline;');
    expect(source.indexOf('.data-table__text--unfolded :deep(.ep-text-whole)')).toBeGreaterThan(source.indexOf('\n.data-table__text :deep(.ep-text-whole)'));
  });

  it('an unfolded text breaks between words, as every text does', () => {
    expect(source).not.toMatch(/overflow-wrap: anywhere/);
  });
});
