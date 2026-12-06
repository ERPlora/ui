import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearLayout, columnHeaders, layOutBox } from '../../testing/dataTable';
import { clearPage, mountTable, settle } from './__tests__/harness';

/** happy-dom lays nothing out: a labelled button is as wide as its text says, an icon one 44px. */
function sizeButtons(labelled: Record<string, number>): void {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.tagName !== 'ION-BUTTON') return 0;
    return labelled[(this.textContent ?? '').trim()] ?? 44;
  });
}

const rows = [{ id: '1', name: 'Ana', status: 'Paid', amount: '10 €', date: '06/12/2026' }];
const LIST = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', minWidth: '4.5rem', priority: 1 },
  { key: 'amount', label: 'Amount', minWidth: '4.5rem', priority: 2 },
  { key: 'date', label: 'Date', priority: 3 },
];
const RETRY = { id: 'retry', label: 'Retry', icon: 'refresh-outline', hidden: (row: { status: string }) => row.status !== 'Failed' };
const TWO_ICONS = [
  { id: 'edit', label: 'Edit', icon: 'create-outline' },
  { id: 'delete', label: 'Delete', icon: 'trash-outline' },
];

afterEach(() => {
  clearLayout();
  vi.restoreAllMocks();
  clearPage();
});

describe('DataTable wired to the measured row actions', () => {
  it('on a phone, two icon buttons fold into «⋮» so a status and an amount fit beside the name', async () => {
    layOutBox(356, 390);
    sizeButtons({});
    const t = mountTable({ rows, columns: LIST, actions: TWO_ICONS }, { attachTo: document.body });
    await settle();
    await settle();
    expect(columnHeaders(t)).toEqual(['Name', 'Status', 'Amount']);
    expect(t.findAll('tbody .data-table__actions ion-button')).toHaveLength(1);
  });

  it('on a desk, keeps the buttons and reserves what a long label measures', async () => {
    layOutBox(128 + 3 * 72 + 128, 1280);
    sizeButtons({ 'View the invoice': 163 });
    const actions = [{ id: 'view', label: 'View the invoice', icon: 'document-outline', showLabel: true }];
    const t = mountTable({ rows, columns: LIST.map((c, i) => (i === 3 ? { ...c, minWidth: '4.5rem' } : c)), actions }, { attachTo: document.body });
    await settle();
    await settle();
    const cols = [...t.element.querySelectorAll('.data-table__table > colgroup > col')] as HTMLElement[];
    // happy-dom does not load the components' styles: no padding, so the cell is the button alone.
    expect(cols.at(-1)?.style.width).toBe('163px');
    expect(columnHeaders(t)).toEqual(['Name', 'Status']);
  });

  it('keeps the row actions column, as wide as «⋮» and its padding, while no row on screen shows an action; a row without one leaves its cell empty', async () => {
    layOutBox(800, 1280);
    sizeButtons({});
    const t = mountTable({ rows, columns: LIST, actions: [RETRY] }, { attachTo: document.body });
    await settle();
    expect(t.findAll('thead .data-table__cell--actions')).toHaveLength(1);
    expect(t.findAll('tbody .data-table__cell--actions')).toHaveLength(1);
    expect(t.findAll('tbody .data-table__cell--actions ion-button')).toHaveLength(0);
    const cols = t.findAll('.data-table__table > colgroup > col');
    expect(cols).toHaveLength(LIST.length + 1);
    expect(cols.at(-1)?.attributes('style')).toBe('width: 52px;');
  });

  it('on a phone, shows the same columns when a row gains an action and when it loses it', async () => {
    layOutBox(356, 390);
    sizeButtons({});
    const t = mountTable({ rows, columns: LIST, actions: [RETRY] }, { attachTo: document.body });
    await settle();
    await settle();
    const before = columnHeaders(t);
    await t.setProps({ rows: [{ ...rows[0], status: 'Failed' }] });
    await settle();
    await settle();
    expect(t.findAll('tbody .data-table__cell--actions ion-button')).toHaveLength(1);
    expect(columnHeaders(t)).toEqual(before);
    await t.setProps({ rows });
    await settle();
    await settle();
    expect(columnHeaders(t)).toEqual(before);
  });

  it('has no row actions column when the table declares no row actions', async () => {
    layOutBox(800, 1280);
    sizeButtons({});
    const t = mountTable({ rows, columns: LIST }, { attachTo: document.body });
    await settle();
    expect(t.findAll('.data-table__cell--actions')).toHaveLength(0);
    expect(t.findAll('.data-table__table > colgroup > col')).toHaveLength(LIST.length);
  });
});
