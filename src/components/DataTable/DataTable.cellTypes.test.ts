// The kinds of cell the table paints itself, in the whole table: how each gives way in a narrow column, shows whole
// under the opened row, and leaves the row alone when the person uses what it holds.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearLayout, layOutBox, openRow } from '../../testing/dataTable';
import { mountTable, settle, text, type Table } from './__tests__/harness';

// The first name and labels are as long as the room their columns keep (184px and 128px, at 8px a character): shorter
// ones would lend the room they do not use to a column that would be cut.
const ROWS = [
  { id: '1', name: 'Bar Pepe de la Plaza Mayor', day: '2026-11-30', total: '120,00 €', back: 'Refunded 20,00 €', apps: ['Bookkeeping', 'Taxes'] },
  { id: '2', name: 'Ana Gil', day: '2026-05-01', total: '9,50 €', back: null, apps: ['Sales'] },
];
type Row = (typeof ROWS)[number];
const COLUMNS = [
  { key: 'name', label: 'Name', identity: { icon: () => 'ion:receipt-outline', image: () => '/ticket.webp' } },
  { key: 'day', label: 'Day', cellType: 'date', priority: 1 },
  { key: 'total', label: 'Total', cellType: 'amount', secondary: (row: Row) => row.back, priority: 2, align: 'right' },
  { key: 'apps', label: 'Apps', cellType: 'tags', tags: (row: Row) => row.apps, priority: 3 },
];

/** A box `px` wide, where a cell laid out whole asks for 8px a character. */
async function tableIn(px: number, props: Record<string, unknown> = {}): Promise<Table> {
  layOutBox(px);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { width: this.tagName === 'UL' ? 0 : (this.textContent ?? '').trim().length * 8 } as DOMRect;
  });
  const t = mountTable({ rows: ROWS, columns: COLUMNS, testid: 'bills', ...props }, { locale: 'es', attachTo: document.body });
  await settle();
  return t;
}

const row = (t: Table, id: string) => t.element.querySelector(`tr[data-id="${id}"]`) as HTMLElement;
const cellText = (t: Table, id: string, column: string) => text(row(t, id).querySelector(`[data-column="${column}"]`));
const gaveWay = (t: Table, column: string) => t.element.querySelectorAll(`tbody [data-column="${column}"] .data-table__gave-way`).length;

afterEach(() => {
  vi.restoreAllMocks();
  clearLayout();
  document.body.replaceChildren();
});

describe('the kinds of cell of the table', () => {
  it('with room, the day is long, the figure keeps its second one and the labels are all there', async () => {
    const t = await tableIn(1280);
    expect(cellText(t, '1', 'day')).toBe('30 nov 2026');
    expect(cellText(t, '1', 'total')).toBe('120,00 €Refunded 20,00 €');
    expect([...row(t, '1').querySelectorAll('.data-table__tag')].map(text)).toEqual(['Bookkeeping', 'Taxes']);
    expect([gaveWay(t, 'day'), gaveWay(t, 'total')]).toEqual([0, 0]);
  });

  it('in a narrow column every day goes short and every second figure leaves, in all the rows alike', async () => {
    // The name keeps 184px, the day 80 of the 88 it asks for, the total 88 of its 128, and the labels their 128.
    const t = await tableIn(184 + 80 + 88 + 128 + 4);
    expect([...t.element.querySelectorAll('.data-table__short')].map((el) => el.textContent)).toEqual(['30/11/26', '1/5/26']);
    expect([gaveWay(t, 'day'), gaveWay(t, 'total')]).toEqual([2, 1]);
  });

  it('under the opened row each one shows whole', async () => {
    const t = await tableIn(240);
    expect(await openRow(t as never, '1')).toEqual({ Day: '30 nov 2026', Total: '120,00 €Refunded 20,00 €', Apps: 'BookkeepingTaxes' });
    expect(t.element.querySelector('.data-table__child .data-table__tags--whole')).not.toBeNull();
    expect(t.element.querySelectorAll('.data-table__child .data-table__gave-way, .data-table__child .data-table__short')).toHaveLength(0);
  });

  it('a tap on the picture of the record leaves the row closed; beside it, it opens', async () => {
    const t = await tableIn(1280, { rowClickable: true });
    (row(t, '1').querySelector('img') as HTMLElement).click();
    expect(t.emitted('rowClick')).toBeUndefined();
    (row(t, '1').querySelector('.data-table__identity-title') as HTMLElement).click();
    expect(t.emitted('rowClick')).toEqual([[ROWS[0]]]);
  });
});
