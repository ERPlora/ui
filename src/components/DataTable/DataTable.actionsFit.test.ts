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
const OPEN = { id: 'open', label: 'Open', icon: 'open-outline' };
const TWO_ICONS = [
  { id: 'edit', label: 'Edit', icon: 'create-outline' },
  { id: 'delete', label: 'Delete', icon: 'trash-outline' },
];
const ALL_HEADERS = ['Name', 'Status', 'Amount', 'Date'];

/** The row’s buttons by action id, «⋮» as `menu`, from their `data-testid` hooks. */
function rowButtons(t: ReturnType<typeof mountTable>): string[] {
  return [...t.element.querySelectorAll('tbody .data-table__actions ion-button')].map((b) => (b.getAttribute('data-testid') ?? '').replace('list-row-1-', ''));
}

async function settled(): Promise<void> {
  await settle();
  await settle();
}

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

  it('keeps a pinned button that paints its label, and reserves what the label measures', async () => {
    layOutBox(128 + 3 * 72 + 128, 1280);
    sizeButtons({ 'View the invoice': 163 });
    const actions = [{ id: 'view', label: 'View the invoice', icon: 'document-outline', showLabel: true, pinned: true }];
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

  it('at 820px, folds a row’s two buttons into «⋮» rather than give up a data column, and shows its button again once it has one', async () => {
    // The name (8rem), a status and an amount (4.5rem) and a date (5.5rem) fit beside one button and its padding.
    layOutBox(128 + 2 * 72 + 88 + 52, 820);
    sizeButtons({});
    const t = mountTable({ rows, columns: LIST, actions: [OPEN, RETRY], testid: 'list' }, { attachTo: document.body });
    await settled();
    expect(columnHeaders(t)).toEqual(ALL_HEADERS);
    expect(rowButtons(t)).toEqual(['open']);
    await t.setProps({ rows: [{ ...rows[0], status: 'Failed' }] });
    await settled();
    expect(columnHeaders(t)).toEqual(ALL_HEADERS);
    expect(rowButtons(t)).toEqual(['menu']);
    await t.setProps({ rows });
    await settled();
    expect(columnHeaders(t)).toEqual(ALL_HEADERS);
    expect(rowButtons(t)).toEqual(['open']);
  });

  it('at 1280px, with room to spare, shows a row’s two buttons', async () => {
    layOutBox(1200, 1280);
    sizeButtons({});
    const t = mountTable({ rows: [{ ...rows[0], status: 'Failed' }], columns: LIST, actions: [OPEN, RETRY], testid: 'list' }, { attachTo: document.body });
    await settled();
    expect(columnHeaders(t)).toEqual(ALL_HEADERS);
    expect(rowButtons(t)).toEqual(['open', 'retry']);
  });

  it('keeps a pinned button in view when the row’s other buttons fold into «⋮»', async () => {
    layOutBox(128 + 2 * 72 + 88 + 100, 820);
    sizeButtons({});
    const pay = { id: 'pay', label: 'Pay', icon: 'cash-outline', pinned: true };
    const t = mountTable({ rows, columns: LIST, actions: [pay, OPEN, RETRY], testid: 'list' }, { attachTo: document.body });
    await settled();
    expect(rowButtons(t)).toEqual(['pay', 'open']);
    await t.setProps({ rows: [{ ...rows[0], status: 'Failed' }] });
    await settled();
    expect(columnHeaders(t)).toEqual(ALL_HEADERS);
    expect(rowButtons(t)).toEqual(['pay', 'menu']);
  });

  it('on a 320 px phone, folds a row’s buttons into «⋮» when beside them a word of the name would break, though no column comes in', async () => {
    // happy-dom lays nothing out: a run of text is 8px a character, so «Electrodomésticos» is 136px.
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
      return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
    });
    // The name with its icon and a 12rem column that fits beside it at no width here: it goes under the row. Beside
    // the arrow and the two buttons and «⋮» (140px) the name keeps 102px; beside «⋮» alone, 190px.
    layOutBox(286, 320);
    sizeButtons({});
    const columns = [
      { key: 'name', label: 'Name', identity: { icon: () => 'ion:cart-outline' } },
      { key: 'notes', label: 'Notes', minWidth: '12rem' },
    ];
    const actions = [...TWO_ICONS, { id: 'copy', label: 'Copy', icon: 'copy-outline', menuOnly: true }];
    const named = (name: string) => [{ id: '1', name, notes: 'Soon' }];
    const t = mountTable({ rows: named('Electrodomésticos'), columns, actions, testid: 'list' }, { attachTo: document.body });
    await settled();
    expect(columnHeaders(t)).toEqual(['Name']);
    expect(rowButtons(t)).toEqual(['menu']);
    await t.setProps({ rows: named('Croissant') });
    await settled();
    expect(rowButtons(t), 'a name that fits beside them keeps the buttons').toEqual(['edit', 'delete', 'menu']);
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
