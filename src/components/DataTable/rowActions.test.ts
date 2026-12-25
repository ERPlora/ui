import { describe, expect, it } from 'vitest';

import { actionsCellPx, actionsCellWidths, inlineActions, listRowActions, toneStyle, visibleActions } from './rowActions';
import type { DataTableAction, DataTableActionCell } from './types';

type Row = { id: string; paid?: boolean };
const row: Row = { id: 'r1' };
const action = (id: string, extra: Partial<DataTableAction<Row>> = {}): DataTableAction<Row> => ({ id, label: id, icon: 'ion:ellipse', ...extra });
const ids = (cell: DataTableActionCell<Row>) => ({ buttons: cell.items.map((slot) => slot.action.id), menu: cell.menu.map((a) => a.id) });

describe('listRowActions: what a row shows as buttons and what goes into «⋮»', () => {
  const fit = { maxInline: 2 };

  it('two buttons at most, in their order; the rest goes into the menu', () => {
    const cell = listRowActions([action('a'), action('b'), action('c'), action('d')], row, fit);
    expect(ids(cell)).toEqual({ buttons: ['a', 'b'], menu: ['c', 'd'] });
  });

  it('no menu when every action has a button', () => {
    expect(ids(listRowActions([action('a'), action('b')], row, fit))).toEqual({ buttons: ['a', 'b'], menu: [] });
  });

  it('a pinned action takes a place first and keeps its order', () => {
    const cell = listRowActions([action('a'), action('b'), action('open', { pinned: true })], row, fit);
    expect(ids(cell)).toEqual({ buttons: ['a', 'open'], menu: ['b'] });
  });

  it('never more than two buttons, even when the table allows more or several are pinned', () => {
    expect(ids(listRowActions([action('a'), action('b'), action('c')], row, { maxInline: 4 })).buttons).toEqual(['a', 'b']);
    const pinned = [action('a', { pinned: true }), action('b', { pinned: true }), action('c', { pinned: true })];
    expect(ids(listRowActions(pinned, row, fit))).toEqual({ buttons: ['a', 'b'], menu: ['c'] });
  });

  it('a smaller `maxInline` keeps fewer buttons', () => {
    expect(ids(listRowActions([action('a'), action('b')], row, { maxInline: 1 }))).toEqual({ buttons: ['a'], menu: ['b'] });
  });

  it('`menuOnly` actions are always in the menu, and hidden ones nowhere', () => {
    const cell = listRowActions([action('delete', { menuOnly: true }), action('edit'), action('pay', { hidden: () => true })], row, fit);
    expect(ids(cell)).toEqual({ buttons: ['edit'], menu: ['delete'] });
  });

  it('whatever the width of the table, the buttons stay the same: the table hides columns, never actions', () => {
    const cell = listRowActions([action('open', { pinned: true }), action('b'), action('c')], row, fit);
    expect(ids(cell)).toEqual({ buttons: ['open', 'b'], menu: ['c'] });
  });
});

describe('the row’s title names each action for a screen reader', () => {
  const fit = { maxInline: 2 };
  const names = (cell: DataTableActionCell<Row>) => [...cell.items.map((slot) => slot.action), ...cell.menu].map((a) => a.ariaLabel?.(row));

  it('its buttons and its «⋮»: «<action>: <title>»', () => {
    const cell = listRowActions([action('Edit'), action('Pay'), action('Delete')], row, { ...fit, title: 'Bar La Plaza' });
    expect(names(cell)).toEqual(['Edit: Bar La Plaza', 'Pay: Bar La Plaza', 'Delete: Bar La Plaza']);
  });

  it('a label read from the row is the one said, and a number title is a name too', () => {
    const cell = listRowActions([action('pay', { label: (r) => `Pay ${r.id}` })], row, { ...fit, title: 42 });
    expect(names(cell)).toEqual(['Pay r1: 42']);
  });

  it('an action that brings its own name keeps it', () => {
    const own = action('Edit', { ariaLabel: (r) => `Edit the order ${r.id}` });
    expect(names(listRowActions([own], row, { ...fit, title: 'Bar La Plaza' }))).toEqual(['Edit the order r1']);
  });

  it('without a title, or a blank one, the short label stays the name', () => {
    expect(names(listRowActions([action('Edit')], row, fit))).toEqual([undefined]);
    expect(names(listRowActions([action('Edit')], row, { ...fit, title: '  ' }))).toEqual([undefined]);
  });
});

describe('row actions', () => {
  type Row = Record<string, unknown>;
  const rows: Row[] = [{ id: 'a', update: null }, { id: 'b', update: '2.0' }];
  const open: DataTableAction<Row> = { id: 'open', label: 'Open', icon: 'open-outline' };
  const update: DataTableAction<Row> = { id: 'update', label: 'Update', icon: 'cloud-download-outline', hidden: (r) => !r.update };

  it('visibleActions drops what is hidden for that row', () => {
    expect(visibleActions([open, update], rows[0]).map((a) => a.id)).toEqual(['open']);
    expect(visibleActions([open, update], rows[1]).map((a) => a.id)).toEqual(['open', 'update']);
  });
});

describe('inlineActions: the actions that keep a button', () => {
  const action = (id: string, extra: Partial<DataTableAction<Row>> = {}): DataTableAction<Row> => ({ id, label: id, icon: 'ellipse', ...extra });
  const open = action('open', { pinned: true });
  const manage = action('manage');
  const pay = action('pay');
  const transfer = action('transfer', { menuOnly: true });
  const ids = (actions: DataTableAction<Row>[]) => actions.map((a) => a.id);

  it('the first `maxInline`, in their order; a pinned one counts first and never leaves', () => {
    expect(ids(inlineActions([manage, pay, action('x')], 2))).toEqual(['manage', 'pay']);
    expect(ids(inlineActions([manage, pay, open], 2)), 'pinned takes a place, kept in order').toEqual(['manage', 'open']);
    expect(ids(inlineActions([open, manage, pay, transfer], 1))).toEqual(['open']);
    expect(ids(inlineActions([open, action('main', { pinned: true }), manage], 1)), 'pinned ones beyond the limit stay').toEqual([
      'open',
      'main',
    ]);
    expect(ids(inlineActions([manage, pay], 0))).toEqual([]);
  });

  it('`menuOnly` never, even pinned', () => {
    expect(ids(inlineActions([action('odd', { pinned: true, menuOnly: true }), manage], 2))).toEqual(['manage']);
    expect(ids(inlineActions([transfer], 2))).toEqual([]);
  });
});

describe('actionsCellPx: the room the row actions take', () => {
  const cell = (items: DataTableAction<Row>[], menu: DataTableAction<Row>[] = []): DataTableActionCell<Row> => ({
    items: items.map((each) => ({ action: each })),
    menu,
  });

  it('nothing without an action to show', () => {
    expect(actionsCellPx([])).toBe(0);
    expect(actionsCellPx([cell([])])).toBe(0);
  });

  it('grows with the buttons of the row that shows most, «⋮» counting as one', () => {
    const one = actionsCellPx([cell([action('a')])]);
    const two = actionsCellPx([cell([action('a')]), cell([action('a')], [action('b')])]);
    const three = actionsCellPx([cell([action('a'), action('b')], [action('c')])]);
    expect(one).toBeGreaterThanOrEqual(44);
    expect(two).toBeGreaterThanOrEqual(one + 44);
    expect(three).toBeGreaterThanOrEqual(two + 44);
  });

  it('a button that paints its text takes more room than an icon', () => {
    const icon = actionsCellPx([cell([action('a')])]);
    expect(actionsCellPx([cell([action('a', { showLabel: true })])])).toBeGreaterThan(icon);
    expect(actionsCellPx([cell([action('a', { icon: undefined })])])).toBeGreaterThan(icon);
  });

  it('a control of the page’s own (`row-actions`) counts as one more button', () => {
    expect(actionsCellPx([cell([action('a')])], 1)).toBeGreaterThanOrEqual(actionsCellPx([cell([action('a')])]) + 44);
    expect(actionsCellPx([], 1)).toBeGreaterThanOrEqual(44);
  });

  it('keeps the cell’s 8px of padding before 44px buttons 4px apart, as the row paints it, and none after them', () => {
    expect(actionsCellPx([cell([action('a')])])).toBe(44 + 8);
    expect(actionsCellPx([cell([action('a')], [action('b')])])).toBe(44 + 4 + 44 + 8);
  });
});

describe('actionsCellWidths: the row actions cell with the rows’ buttons, and folded into «⋮»', () => {
  const rows: Row[] = [{ id: 'r1' }, { id: 'r2', paid: true }];
  const fit = { maxInline: 2, extraButtons: 0 };
  const cellPx = (buttons: number) => buttons * 44 + (buttons - 1) * 4 + 8;

  it('folded, only «⋮» is left, holding what the buttons did', () => {
    expect(actionsCellWidths([action('edit'), action('delete')], rows, fit)).toEqual({ buttons: cellPx(2), folded: cellPx(1) });
  });

  it('a pinned action keeps its button when the rest fold', () => {
    expect(actionsCellWidths([action('open', { pinned: true }), action('edit'), action('delete')], rows, fit)).toEqual({
      buttons: cellPx(3),
      folded: cellPx(2),
    });
  });

  it('measures the row that shows most, and counts the page’s own controls in both', () => {
    const pay = action('pay', { hidden: (row: Row) => row.paid === true });
    expect(actionsCellWidths([pay], [rows[1]], fit)).toEqual({ buttons: 0, folded: 0 });
    expect(actionsCellWidths([pay], rows, { ...fit, extraButtons: 1 })).toEqual({ buttons: cellPx(2), folded: cellPx(2) });
  });
});

describe('toneStyle', () => {
  it('paints from the --ion-color token with Ionic’s default hex', () => {
    expect(toneStyle('danger', 'clear')).toBe('--color: var(--ion-color-danger, #c5000f);');
    expect(toneStyle('medium', 'text')).toBe('color: var(--ion-color-medium, #636469);');
    // The yellow of the warnings does not read as text nor as an icon: the action takes their text colour.
    expect(toneStyle('warning', 'clear')).toBe('--color: var(--ep-warning-text, #7a4f00);');
    expect(toneStyle('warning', 'text')).toBe('color: var(--ep-warning-text, #7a4f00);');
    expect(toneStyle('brand', 'clear')).toBe('--color: var(--ion-color-brand);');
  });
  it('refuses an empty or unsafe tone (it goes into CSS)', () => {
    expect(toneStyle(undefined, 'clear')).toBeUndefined();
    expect(toneStyle('red;}', 'clear')).toBeUndefined();
  });
});
