// DataTable layout with the browser's measurements played back (happy-dom lays nothing out): the box the rows have,
// measured when it arrives and whenever it changes, never a sideways scroll; what a phone is; and `fill` with content
// after it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearLayout, layOutBox, resize } from '../../testing/dataTable';
import { clearPage, headers, mountTable, settle, text, viewport } from './__tests__/harness';
import { tableViewSource } from './__tests__/part-sources';

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  clearLayout();
  vi.restoreAllMocks();
  clearPage();
});

const NAME = [{ key: 'name', label: 'Name' }];
const ROWS = [{ id: 1, name: 'Corte', price: '10 €', time: '30 min' }, { id: 2, name: 'Barba', price: '8 €', time: '20 min' }];
const COLUMNS = [...NAME, { key: 'price', label: 'Price' }, { key: 'time', label: 'Time' }];

describe('the table never scrolls sideways', () => {
  it('its columns share the box’s width, and what does not fit waits under the row instead', () => {
    const style = tableViewSource.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '';
    expect(style).toMatch(/\.data-table__table \{[^}]*width: 100%;[^}]*table-layout: fixed;/);
    expect(style).toMatch(/\.data-table__scroll \{[^}]*overflow-x: hidden;/);
  });

  it('a box that only gets its width after the render (Ionic hydrating) is fitted once it has it', async () => {
    layOutBox(0);
    const t = mountTable({ rows: ROWS, columns: COLUMNS });
    await settle();
    expect(headers(t)).toEqual(['Name', 'Price', 'Time']);
    await resize(128 + 88);
    expect(headers(t)).toEqual(['Name', '+2']);
  });

  it('the box narrowing (a side menu, the filters panel beside it) gives columns up; widening takes them back', async () => {
    layOutBox(128 + 2 * 88);
    const t = mountTable({ rows: ROWS, columns: COLUMNS });
    await settle();
    await settle();
    expect(headers(t)).toEqual(['Name', 'Price', 'Time']);
    await resize(128 + 2 * 88 - 1);
    expect(headers(t)).toEqual(['Name', 'Price', '+1']);
    await resize(1200);
    expect(headers(t)).toEqual(['Name', 'Price', 'Time']);
  });
});

describe('the visual structure around the cells', () => {
  it('keeps a visually hidden caption when the table has no title', async () => {
    layOutBox(800);
    const t = mountTable({ rows: ROWS, columns: NAME });
    await settle();
    const caption = t.find('.data-table__table > caption');
    expect(caption.exists()).toBe(true);
    expect(caption.classes()).toContain('data-table__sr-only');
    expect(caption.text()).toBe('');
  });

  it('puts every root of a cell slot inside the same flex content box', async () => {
    layOutBox(800);
    const t = mountTable(
      { rows: ROWS, columns: [{ key: 'name', label: 'Name', cell: 'name' }] },
      { slots: { name: '<template #name="{ value }"><strong class="first">{{ value }}</strong><span class="second">Available</span></template>' } },
    );
    await settle();
    const content = t.find('th.data-table__cell--identity > .data-table__cell-content');
    expect(content.exists()).toBe(true);
    expect(content.find(':scope > .first').exists()).toBe(true);
    expect(content.find(':scope > .second').exists()).toBe(true);
  });

  it('does not print the raw boolean beside the switch that represents it', async () => {
    layOutBox(800);
    const t = mountTable({
      rows: [{ id: 'app', name: 'Invoicing', on: true }],
      columns: [
        { key: 'name', label: 'Name' },
        { key: 'on', label: 'Active', toggle: { checked: (row: { on: boolean }) => row.on, label: () => 'Turn off' } },
      ],
    });
    await settle();
    const cell = t.find('tbody ion-toggle').element.closest('td');
    expect(text(cell)).toBe('');
  });
});

describe('a phone', () => {
  it('is a window of 640 px or less, whatever the table', async () => {
    const queries: string[] = [];
    vi.stubGlobal('matchMedia', (query: string) => {
      queries.push(query);
      return { media: query, matches: false, addEventListener: () => {}, removeEventListener: () => {} };
    });
    mountTable({ rows: ROWS, columns: NAME });
    await settle();
    expect(queries).toContain('(max-width: 640px)');
  });

  it('keeps the column chooser and drops the rows-per-page select (its rows grow at the end); a desk has both', async () => {
    viewport(true);
    const phone = mountTable({ rows: ROWS, columns: COLUMNS, addable: true });
    viewport(false);
    const desk = mountTable({ rows: ROWS, columns: COLUMNS, addable: true });
    await settle();
    expect(phone.find('.data-table__columns-button').exists()).toBe(true);
    expect(phone.find('.data-table__page-size-select').exists()).toBe(false);
    expect(desk.find('.data-table__columns-button').exists()).toBe(true);
    expect(desk.find('.data-table__page-size-select').exists()).toBe(true);
  });

  it('paints the same table as a desk', async () => {
    viewport(true);
    const t = mountTable({ rows: ROWS, columns: COLUMNS });
    await settle();
    expect(t.find('table.data-table__table').exists()).toBe(true);
    expect(headers(t)).toEqual(['Name', 'Price', 'Time']);
  });
});

describe('`fill`: on a phone the list grows with the page when content follows it', () => {
  it('is marked while an in-flow element follows the table, not for out-of-flow or hidden ones', async () => {
    viewport(true);
    const page = document.createElement('div');
    document.body.appendChild(page);
    const t = mountTable({ rows: ROWS, columns: NAME, fill: true }, { attachTo: page });
    await settle();
    expect(t.classes()).toContain('data-table--fill');
    expect(t.classes()).not.toContain('data-table--content-after');
    // The page the table lives in (VTU may wrap it in a mount point of its own).
    const parent = t.element.parentElement as HTMLElement;
    const notice = document.createElement('h3');
    parent.appendChild(notice);
    await settle();
    expect(t.classes()).toContain('data-table--content-after');
    notice.style.display = 'none';
    await settle();
    expect(t.classes()).not.toContain('data-table--content-after');
    notice.remove();
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    parent.appendChild(overlay);
    await settle();
    expect(t.classes()).not.toContain('data-table--content-after');
    expect(text(t.element)).toContain('Corte');
  });

  it('a table without `fill` is never marked', async () => {
    const page = document.createElement('div');
    document.body.appendChild(page);
    const t = mountTable({ rows: ROWS, columns: NAME }, { attachTo: page });
    (t.element.parentElement as HTMLElement).appendChild(document.createElement('h3'));
    window.dispatchEvent(new Event('resize'));
    await settle();
    expect(t.classes()).not.toContain('data-table--content-after');
  });
});
