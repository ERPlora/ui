import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import Part from './DataTableRow.vue';
import { clip, tap } from './__tests__/harness';
import { rowSource } from './__tests__/part-sources';
import type { DataTableColumn } from './types';

type App = { id: string; name: string; total: string };
const row: App = { id: '1', name: 'Invoicing', total: '10,00 €' };
const COLUMNS: DataTableColumn<App>[] = [
  { key: 'name', label: 'App' },
  { key: 'total', label: 'Total', align: 'right' },
];

function mountRow(props: Record<string, unknown> = {}, slots: Record<string, string> = {}, locale: 'en' | 'es' = 'en') {
  return mount(Part as Component, {
    props: { row, rowId: '1', shown: COLUMNS, title: 'Invoicing', actions: { items: [], menu: [] }, testid: 'apps', childId: 'apps-1-detail', ...props },
    slots,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('DataTableRow: one record as a row of the table', () => {
  it('its first column is the row’s header and the others its cells, in order, with the hooks of the row', () => {
    const tr = mountRow().find('tr');
    expect(tr.attributes()).toMatchObject({ 'data-testid': 'apps-row', 'data-id': '1' });
    expect(tr.find('th').attributes('scope')).toBe('row');
    expect(tr.find('th').text()).toBe('Invoicing');
    expect(tr.findAll('td').map((cell) => cell.text())).toEqual(['10,00 €']);
    expect(tr.findAll('td')[0].classes()).toContain('data-table__cell--right');
  });

  it('marks the cells whose text is never cut, which the table measures whole: a figure, a day with its time and a text', () => {
    const marked = (shown: DataTableColumn<App>[]) => mountRow({ shown }).findAll('td').map((cell) => cell.classes().includes('data-table__cell--whole'));
    expect(marked(COLUMNS)).toEqual([true]);
    const booked: DataTableColumn<App> = { key: 'total', label: 'Booked', cellType: 'dateTime', format: () => '27 nov 2026 · 6:39' };
    expect(marked([COLUMNS[0], { key: 'id', label: 'No.' }, booked])).toEqual([true, true]);
    expect(marked([COLUMNS[0], { key: 'id', label: 'No.', cell: 'code' }, { key: 'total', label: 'Day', cellType: 'date' }])).toEqual([false, false]);
  });

  it('beside the name, the last column’s text short of room breaks between words over its lines instead of ending in «…»', () => {
    const table: DataTableColumn<App> = { key: 'total', label: 'Table' };
    const wraps = (shown: DataTableColumn<App>[], tight: string[]) =>
      mountRow({ shown, tight: new Set(tight) }).findAll('td').map((cell) => cell.classes().includes('data-table__cell--wraps'));
    expect(wraps([COLUMNS[0], table], ['total'])).toEqual([true]);
    expect(wraps([COLUMNS[0], table], []), 'with room, one line').toEqual([false]);
    expect(wraps([COLUMNS[0], COLUMNS[1]], ['total']), 'a figure is never short of room').toEqual([false]);
    expect(wraps([COLUMNS[0], { key: 'id', label: 'No.' }, table], ['total']), 'with another column, it leaves first').toEqual([false, false]);
    // Its lines break between words; measured, it is one line, as every text the table keeps whole.
    const style = rowSource.replace(/\s+/g, ' ');
    expect(style).toContain('.data-table__cell--wraps :deep(.data-table__text) { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: break-word; word-break: normal; }');
    expect(style).toContain('[data-measuring] .data-table__cell--wraps :deep(.data-table__text) { white-space: nowrap; }');
    for (const cell of ['identity', 'wraps']) expect(style, cell).toContain(`.data-table__cell--${cell} :deep(.data-table__text .ep-text-whole) { display: inline-block; }`);
  });

  it('marks the cells of a day, which goes short rather than be cut: a check of the page reads them as it reads a figure', () => {
    const day: DataTableColumn<App> = { key: 'total', label: 'Valid from', cellType: 'date', format: () => '1 Sept 2012' };
    const marked = mountRow({ shown: [COLUMNS[0], { key: 'id', label: 'No.' }, day] }).findAll('td');
    expect(marked.map((cell) => cell.classes().includes('data-table__cell--date'))).toEqual([false, true]);
  });

  it('forwards the cell slots and hands over a click, Enter, Space and its checkbox', async () => {
    const wrapper = mountRow(
      { clickable: true, selectable: true, shown: [{ key: 'name', label: 'App', cell: 'name' }, COLUMNS[1]] },
      { name: '<template #name="{ value }"><strong class="own">{{ value }}</strong></template>' },
    );
    expect(wrapper.find('.own').text()).toBe('Invoicing');
    await wrapper.find('tr').trigger('click');
    await wrapper.find('tr').trigger('keydown', { key: ' ' });
    await wrapper.find('ion-checkbox').trigger('ionChange', { checked: true });
    expect(wrapper.emitted('open')).toEqual([[row], [row]]);
    expect(wrapper.emitted('select')).toEqual([['1']]);
  });

  it('with columns under it, ends with an arrow that says which row it opens and whether it is open', async () => {
    const wrapper = mountRow({ expandable: true, clickable: true });
    const arrow = wrapper.find('[data-testid="apps-row-1-expand"]');
    expect(arrow.element.tagName).toBe('BUTTON');
    expect(arrow.attributes()).toMatchObject({
      type: 'button',
      'aria-expanded': 'false',
      'aria-controls': 'apps-1-detail',
      'aria-label': 'Show hidden fields: Invoicing',
      title: 'Show hidden fields: Invoicing',
    });
    await arrow.trigger('click');
    expect(wrapper.emitted('expand')).toEqual([['1']]);
    expect(wrapper.emitted('open')).toBeUndefined();
    await wrapper.setProps({ expanded: true });
    expect(arrow.attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-label': 'Hide hidden fields: Invoicing' });
    expect(wrapper.find('tr').classes()).toContain('data-table__row--expanded');
  });

  it('names its arrow in Spanish, and by its label alone for a row without a title', () => {
    expect(mountRow({ expandable: true }, {}, 'es').find('.data-table__expand').attributes('aria-label')).toBe('Mostrar campos ocultos: Invoicing');
    expect(mountRow({ expandable: true, title: '' }).find('.data-table__expand').attributes('aria-label')).toBe('Show hidden fields');
  });

  it('without columns under it there is no arrow', () => {
    expect(mountRow().find('.data-table__expand').exists()).toBe(false);
  });

  it('a tap in an actions cell, in the row actions or on its checkbox never opens the row', async () => {
    const wrapper = mountRow(
      { clickable: true, selectable: true, hasActions: true, shown: [COLUMNS[0], { key: 'go', label: 'Go', cellType: 'actions', cell: 'go' }] },
      { go: '<template #go><button class="own-button">Go</button></template>' },
    );
    await wrapper.find('.own-button').trigger('click');
    await wrapper.find('.data-table__cell--actions').trigger('click');
    await wrapper.find('.data-table__select-cell').trigger('click');
    expect(wrapper.emitted('open')).toBeUndefined();
  });

  it('a touch on a text cut in a row that does not open unfolds it; a mouse leaves it', async () => {
    const wrapper = mountRow();
    const text = wrapper.find('th .data-table__text').element as HTMLElement;
    clip(text, true);
    await tap(text, 'mouse');
    expect(text.classList.contains('data-table__text--unfolded')).toBe(false);
    await tap(text, 'touch');
    expect(text.classList.contains('data-table__text--unfolded')).toBe(true);
  });
});
