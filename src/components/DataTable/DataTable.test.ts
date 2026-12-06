import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { byTestId, clearPage, click, clip, dataRows, headers, ionChange, mountTable, NAME, PEOPLE, settle, tap, text, type, viewport } from './__tests__/harness';

type Row = Record<string, unknown>;

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  clearPage();
  document.documentElement.lang = '';
});

/** The cells of a row: its header (the first column) and its other cells, in order. */
const cellsOf = (row: Element) => [...row.querySelectorAll(':scope > th, :scope > td')];
/** Opens the column chooser and puts a column in the table, or under the row. */
async function placeColumn(t: ReturnType<typeof mountTable>, key: string, inTable: boolean): Promise<void> {
  await click(t.element.querySelector('.data-table__columns-button'));
  await ionChange(t.element.querySelector(`[data-testid="list-column-${key}"]`)!, { checked: inTable });
  await click(t.element.querySelector('[data-testid="list-columns-close"]'));
}

describe('one real table', () => {
  it('a <table> with a header row and one row per record, the first column as the row’s header', async () => {
    const t = mountTable({ columns: [...NAME, { key: 'city', label: 'City' }], rows: [{ id: 1, name: 'Ana', city: 'Vigo' }] });
    await settle();
    const table = t.find('table.data-table__table');
    expect(table.findAll('thead > tr')).toHaveLength(1);
    expect(headers(t)).toEqual(['Name', 'City']);
    const [row] = dataRows(t);
    expect(row.parentElement?.tagName).toBe('TBODY');
    expect(cellsOf(row).map((cell) => [cell.tagName, cell.getAttribute('scope'), text(cell)])).toEqual([
      ['TH', 'row', 'Ana'],
      ['TD', null, 'Vigo'],
    ]);
  });

  it('each column takes its minimum width and the first one what the others leave, after the checkbox', async () => {
    const t = mountTable({ columns: [...NAME, { key: 'n', label: 'N', minWidth: '8rem' }, { key: 'c', label: 'C' }], rows: PEOPLE, selectable: true });
    await settle();
    const cols = [...t.element.querySelectorAll('.data-table__table > colgroup > col')] as HTMLElement[];
    expect(cols.map((col) => col.style.width)).toEqual(['44px', '', '8rem', '5.5rem']);
  });

  it('aligns cells and headers to the right or centre', async () => {
    const t = mountTable({ columns: [...NAME, { key: 'total', label: 'Total', align: 'right' }, { key: 'n', label: 'N', align: 'center' }], rows: [{ id: 1, name: 'A', total: 3, n: 1 }] });
    await settle();
    const [, total, n] = t.findAll('.data-table__table > thead th');
    expect(total.classes()).toContain('data-table__cell--right');
    expect(n.classes()).toContain('data-table__cell--center');
    expect(cellsOf(dataRows(t)[0])[1].classList.contains('data-table__cell--right')).toBe(true);
  });

  it('a column with `cell` is painted by that scoped slot (row, value, column, where)', async () => {
    const t = mountTable(
      { columns: [...NAME, { key: 'status', label: 'Status', cell: 'status' }], rows: [{ id: 1, name: 'A', status: 'open' }] },
      { slots: { status: `<template #status="{ row, value, column, detail }"><b class="pill">{{ column.label }}:{{ value }}:{{ row.id }}:{{ detail }}</b></template>` } },
    );
    await settle();
    const cell = cellsOf(dataRows(t)[0])[1];
    expect(cell.querySelector(':scope > b.pill')?.textContent).toBe('Status:open:1:false');
    expect(cell.querySelector('[title]'), 'a slot cell gets no title').toBeNull();
  });

  it('a `hidden` column waits under the row until the person puts it in the table', async () => {
    const t = mountTable({ columns: [...NAME, { key: 'cat', label: 'Category', hidden: true }], rows: [{ id: 1, name: 'Caja', cat: 'Sales' }], testid: 'list' });
    await settle();
    expect(headers(t)).toEqual(['Name', '+1']);
    await placeColumn(t, 'cat', true);
    expect(headers(t)).toEqual(['Name', 'Category']);
    expect(t.emitted('update:columnChoice')).toEqual([[{ cat: 'table' }]]);
  });

  it('a column under the row still sorts the rows', async () => {
    const t = mountTable({
      columns: [{ key: 'name', label: 'App' }, { key: 'cat', label: 'Category', hidden: true }],
      rows: [{ id: 1, name: 'Caja', cat: 'Ventas' }, { id: 2, name: 'Agenda', cat: 'Clientes' }],
      testid: 'list',
    });
    await settle();
    await placeColumn(t, 'cat', true);
    await click(t.findAll('.data-table__sort')[1].element);
    await placeColumn(t, 'cat', false);
    expect(dataRows(t).map((r) => text(cellsOf(r)[0]))).toEqual(['Agenda', 'Caja']);
  });
});

describe('a clipped cell can be read in full', () => {
  const LONG = 'Se consume en el local (servicio de restauración)';
  const ROWS = [
    { id: '1', name: 'Menú del día', mode: LONG, note: '' },
    { id: '2', name: 'Menú infantil', mode: 'Para llevar', note: null },
  ];
  const COLUMNS = [{ key: 'name', label: 'Nombre' }, { key: 'mode', label: 'Cómo se vende' }, { key: 'note', label: 'Nota' }];
  const span = (t: ReturnType<typeof mountTable>, key: string, col: number) =>
    t.element.querySelector(`[data-testid="combos-row"][data-id="${key}"]`)?.querySelectorAll('.data-table__cell')[col]?.querySelector('.data-table__text') as HTMLElement;

  it('carries the full painted (formatted) text as the native title; an empty cell has none', async () => {
    const t = mountTable({ columns: [COLUMNS[0], { ...COLUMNS[1], format: (v: unknown) => `» ${String(v)}` }, COLUMNS[2]], rows: ROWS, testid: 'combos' });
    await settle();
    expect(span(t, '1', 1).getAttribute('title')).toBe(`» ${LONG}`);
    expect(span(t, '1', 1).textContent).toBe(`» ${LONG}`);
    expect(span(t, '1', 2).hasAttribute('title')).toBe(false);
    expect(span(t, '2', 2).hasAttribute('title')).toBe(false);
  });

  it('the header label carries its full text as title too', async () => {
    const t = mountTable({ columns: COLUMNS, rows: ROWS });
    await settle();
    const label = t.findAll('.data-table__table > thead th')[1].find('.data-table__sort > span');
    expect(label.attributes('title')).toBe('Cómo se vende');
  });

  it('touch, rows that open nothing: a tap on a clipped cell unfolds only that cell', async () => {
    const t = mountTable({ columns: COLUMNS, rows: ROWS, testid: 'combos' });
    await settle();
    clip(span(t, '1', 1), true);
    await tap(span(t, '1', 1), 'touch');
    expect(span(t, '1', 1).classList.contains('data-table__text--unfolded')).toBe(true);
    expect(span(t, '1', 0).classList.contains('data-table__text--unfolded')).toBe(false);
    expect(span(t, '2', 1).classList.contains('data-table__text--unfolded')).toBe(false);
  });

  it('a cell that fits, a mouse click, or rows that open a record never unfold', async () => {
    const t = mountTable({ columns: COLUMNS, rows: ROWS, testid: 'combos' });
    await settle();
    clip(span(t, '2', 1), false);
    await tap(span(t, '2', 1), 'touch');
    clip(span(t, '1', 1), true);
    await tap(span(t, '1', 1), 'mouse');
    expect(t.findAll('.data-table__text--unfolded')).toHaveLength(0);

    const opening = mountTable({ columns: COLUMNS, rows: ROWS, testid: 'combos', rowClickable: true });
    await settle();
    clip(span(opening, '1', 1), true);
    await tap(span(opening, '1', 1), 'touch');
    expect(opening.findAll('.data-table__text--unfolded')).toHaveLength(0);
    expect(opening.emitted('rowClick')).toEqual([[ROWS[0]]]);
  });

  it('new rows start folded again', async () => {
    const t = mountTable({ columns: COLUMNS, rows: ROWS, testid: 'combos' });
    await settle();
    clip(span(t, '1', 1), true);
    await tap(span(t, '1', 1), 'touch');
    await t.setProps({ rows: [...ROWS] });
    await settle();
    expect(t.findAll('.data-table__text--unfolded')).toHaveLength(0);
  });
});

describe('search (client filters in memory; server only tells)', () => {
  const ROWS = [{ id: 1, name: 'García' }, { id: 2, name: 'Pérez' }];
  const bar = (t: ReturnType<typeof mountTable>) => t.element.querySelector('ion-searchbar') as HTMLElement & { value?: string };

  it('appears with `searchable` or `searchKeys`; placeholder from the labels', async () => {
    const none = mountTable({ rows: ROWS, columns: NAME });
    const keys = mountTable({ rows: ROWS, columns: NAME, searchKeys: ['name'] }, { locale: 'es' });
    const own = mountTable({ rows: ROWS, columns: NAME, searchable: true, searchPlaceholder: 'Search users…' });
    await settle();
    expect(none.find('ion-searchbar').exists()).toBe(false);
    expect((keys.find('ion-searchbar').element as unknown as { placeholder?: string }).placeholder).toBe('Buscar…');
    expect((own.find('ion-searchbar').element as unknown as { placeholder?: string }).placeholder).toBe('Search users…');
  });

  it('client mode filters by the search keys and tells the v-model', async () => {
    const t = mountTable({ rows: ROWS, columns: NAME, searchKeys: ['name'] });
    await settle();
    await type(t, 'gar');
    expect(dataRows(t).map((r) => text(r))).toEqual(['García']);
    expect(t.emitted('update:search')).toEqual([['gar']]);
  });

  it('server mode emits what was typed and leaves the rows alone', async () => {
    const t = mountTable({ rows: ROWS, columns: NAME, serverSide: true, searchable: true, total: 2 });
    await settle();
    await type(t, 'Gar');
    expect(t.emitted('update:search')).toEqual([['Gar']]);
    expect(dataRows(t)).toHaveLength(2);
  });

  it('a `search` set from outside shows in the box, filters (client), and is not echoed back', async () => {
    const t = mountTable({ rows: ROWS, columns: NAME, searchKeys: ['name'] });
    await settle();
    await t.setProps({ search: 'García' });
    await settle();
    expect(bar(t).value).toBe('García');
    expect(dataRows(t).map((r) => text(r))).toEqual(['García']);
    expect(t.emitted('update:search')).toBeUndefined();
    const server = mountTable({ rows: ROWS, columns: NAME, serverSide: true, searchable: true, total: 1, search: 'García' });
    await settle();
    expect(bar(server).value).toBe('García');
  });

  it('server mode: clearing the search from outside empties the box too', async () => {
    const t = mountTable({ rows: ROWS, columns: NAME, serverSide: true, searchable: true, total: 2, search: 'García' });
    await settle();
    await t.setProps({ search: '' });
    await settle();
    expect(bar(t).value).toBe('');
  });

  it('`search` back to undefined releases control instead of blanking the box', async () => {
    const t = mountTable({ rows: ROWS, columns: NAME, searchKeys: ['name'], search: 'García' });
    await settle();
    await t.setProps({ search: undefined });
    await settle();
    expect(bar(t).value).toBe('García');
    expect(t.text()).toContain('García');
  });

  it('client mode: a search from outside starts at the first page of the new result set', async () => {
    const t = mountTable({ rows: ROWS, columns: NAME, searchKeys: ['name'], pageSize: 1 });
    await settle();
    await click(t.findAll('.data-table__page')[1].element);
    expect(t.text()).toContain('Pérez');
    await t.setProps({ search: 'García' });
    await settle();
    expect(dataRows(t).map((r) => text(r))).toEqual(['García']);
    await t.setProps({ search: '' });
    await settle();
    expect(dataRows(t).map((r) => text(r)), 'back to page 1, not to the old page 2').toEqual(['García']);
  });
});

describe('sorting', () => {
  const ROWS = [{ id: '1', name: 'Big', total: 100 }, { id: '2', name: 'Small', total: 9.5 }, { id: '3', name: 'Mid', total: 20 }];
  const COLUMNS = [{ key: 'name', label: 'Name' }, { key: 'total', label: 'Total', format: (v: unknown) => `${String(v)} €` }];
  const header = (t: ReturnType<typeof mountTable>, label: string) =>
    t.findAll('.data-table__table > thead th').find((h) => h.text().includes(label))!.element;
  /** A tap on the header: on its sort button when it has one. */
  const sortBy = (t: ReturnType<typeof mountTable>, label: string) => click(header(t, label).querySelector('button') ?? header(t, label));
  const firstCells = (t: ReturnType<typeof mountTable>) => dataRows(t).map((r) => r.querySelector('th')?.textContent);
  const caret = (t: ReturnType<typeof mountTable>, label: string) => header(t, label).querySelector('.data-table__caret');
  const icon = (t: ReturnType<typeof mountTable>, label: string) =>
    (caret(t, label)?.querySelector('ion-icon') as HTMLElement & { icon?: string } | undefined)?.icon ?? '';

  it('client mode: every column sorts by default (asc, then desc), the caret shows which and how', async () => {
    const t = mountTable({ rows: ROWS, columns: COLUMNS });
    await settle();
    expect(header(t, 'Total').querySelector('button.data-table__sort')).not.toBeNull();
    expect(caret(t, 'Total')?.classList.contains('data-table__caret--active')).toBe(false);
    expect(icon(t, 'Total')).toContain('svg');
    const neutral = icon(t, 'Total');
    await sortBy(t, 'Total');
    expect(firstCells(t)).toEqual(['Small', 'Mid', 'Big']);
    expect(caret(t, 'Total')?.classList.contains('data-table__caret--active')).toBe(true);
    const asc = icon(t, 'Total');
    await sortBy(t, 'Total');
    expect(firstCells(t)).toEqual(['Big', 'Mid', 'Small']);
    expect(new Set([neutral, asc, icon(t, 'Total')]).size, 'three different carets').toBe(3);
    expect(t.emitted('sortChange'), 'client mode sorts by itself, and tells the parent').toEqual([[{ sort: 'total', dir: 'asc' }], [{ sort: 'total', dir: 'desc' }]]);
  });

  it('client mode: a sort the parent hands over orders the rows', async () => {
    const t = mountTable({ rows: ROWS, columns: COLUMNS, sort: 'total', sortDir: 'desc' });
    await settle();
    expect(firstCells(t)).toEqual(['Big', 'Mid', 'Small']);
    expect(header(t, 'Total').getAttribute('aria-sort')).toBe('descending');
  });

  it('client mode: `sortable: false` opts a column out', async () => {
    const t = mountTable({ rows: ROWS, columns: [COLUMNS[0], { ...COLUMNS[1], sortable: false }] });
    await settle();
    expect(header(t, 'Total').querySelector('button')).toBeNull();
    expect(caret(t, 'Total')).toBeNull();
    await sortBy(t, 'Total');
    expect(firstCells(t)).toEqual(['Big', 'Small', 'Mid']);
  });

  it('server mode: asks with sortChange and keeps the rows as they came; only `sortable` columns', async () => {
    const t = mountTable({ rows: ROWS, columns: [COLUMNS[0], { ...COLUMNS[1], sortable: true }], serverSide: true, total: 3 });
    await settle();
    await sortBy(t, 'Total');
    await sortBy(t, 'Name');
    expect(t.emitted('sortChange')).toEqual([[{ sort: 'total', dir: 'asc' }]]);
    expect(firstCells(t)).toEqual(['Big', 'Small', 'Mid']);
  });

  it('server mode: the caret follows `sort`/`sortDir`, and asks the other direction on the active column', async () => {
    const t = mountTable({ rows: ROWS, columns: [COLUMNS[0], { ...COLUMNS[1], sortable: true }], serverSide: true, total: 3, sort: 'total', sortDir: 'asc' });
    await settle();
    expect(caret(t, 'Total')?.classList.contains('data-table__caret--active')).toBe(true);
    await sortBy(t, 'Total');
    expect(t.emitted('sortChange')).toEqual([[{ sort: 'total', dir: 'desc' }]]);
  });
});

describe('a row opens its record when the consumer asks for it', () => {
  const ACTIONS = [{ id: 'open', label: 'Open' }];

  it('`rowClickable`: a click on the row emits rowClick with the record; it looks and acts as a control', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, rowClickable: true });
    await settle();
    await click(dataRows(t)[1]);
    expect(t.emitted('rowClick')).toEqual([[PEOPLE[1]]]);
    const row = dataRows(t)[0];
    expect(row.classList.contains('data-table__row--clickable')).toBe(true);
    expect(row.getAttribute('tabindex')).toBe('0');
  });

  it('Enter and Space activate it (and Space does not scroll the page)', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, rowClickable: true });
    await settle();
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    dataRows(t)[0].dispatchEvent(enter);
    dataRows(t)[0].dispatchEvent(space);
    dataRows(t)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(t.emitted('rowClick')).toHaveLength(2);
    expect(space.defaultPrevented).toBe(true);
  });

  it('without it the row stays mute and out of the tab order', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME });
    await settle();
    await click(dataRows(t)[0]);
    expect(t.emitted('rowClick')).toBeUndefined();
    expect(dataRows(t)[0].hasAttribute('tabindex')).toBe(false);
    expect(dataRows(t)[0].classList.contains('data-table__row--clickable')).toBe(false);
  });

  it('a row action or the selection checkbox does not also open the record', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, rowClickable: true, selectable: true, actions: ACTIONS });
    await settle();
    await click(dataRows(t)[0].querySelector('.data-table__actions ion-button'));
    await click(dataRows(t)[0].querySelector('.data-table__select-cell ion-checkbox'));
    expect(t.emitted('action')).toEqual([[{ actionId: 'open', row: PEOPLE[0] }]]);
    expect(t.emitted('rowClick')).toBeUndefined();
  });
});

describe('selection', () => {
  const checkbox = (row: Element) => row.querySelector('.data-table__select-cell ion-checkbox') as HTMLElement & { checked?: boolean };
  const headCheckbox = (t: ReturnType<typeof mountTable>) =>
    t.element.querySelector('.data-table__head ion-checkbox') as HTMLElement & { checked?: boolean };

  it('a checkbox column; picking a row selects it, marks it and shows the selection bar', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, selectable: true });
    await settle();
    expect(checkbox(dataRows(t)[0]).getAttribute('aria-label')).toBe('Select row');
    expect(headCheckbox(t).getAttribute('aria-label')).toBe('Select all');
    expect(t.find('.data-table__selection-bar').exists()).toBe(false);
    await ionChange(checkbox(dataRows(t)[1]));
    expect(t.emitted('update:selected')).toEqual([[['2']]]);
    expect(dataRows(t)[1].classList.contains('data-table__row--selected')).toBe(true);
    expect(checkbox(dataRows(t)[1]).checked).toBe(true);
    expect(t.find('.data-table__selection-bar strong').text()).toBe('1 selected');
  });

  it('select all, then none; «Clear» empties it', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, selectable: true });
    await settle();
    await ionChange(headCheckbox(t));
    expect(t.emitted('update:selected')?.at(-1)).toEqual([['1', '2']]);
    expect(headCheckbox(t).checked).toBe(true);
    await ionChange(headCheckbox(t));
    expect(t.emitted('update:selected')?.at(-1)).toEqual([[]]);
    await ionChange(headCheckbox(t));
    await click(t.find('.data-table__selection-clear').element);
    expect(t.emitted('update:selected')?.at(-1)).toEqual([[]]);
    expect(t.find('.data-table__selection-bar').exists()).toBe(false);
  });

  it('controlled with v-model:selected: the prop is the selection', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, selectable: true, selected: ['1'] }, { locale: 'es' });
    await settle();
    expect(dataRows(t)[0].classList.contains('data-table__row--selected')).toBe(true);
    expect(t.find('.data-table__selection-bar strong').text()).toBe('1 seleccionado');
    await ionChange(checkbox(dataRows(t)[1]));
    expect(t.emitted('update:selected')).toEqual([[['1', '2']]]);
    expect(dataRows(t)[1].classList.contains('data-table__row--selected'), 'the parent did not take it').toBe(false);
    await t.setProps({ selected: ['1', '2'] });
    await settle();
    expect(dataRows(t)[1].classList.contains('data-table__row--selected')).toBe(true);
    expect(t.find('.data-table__selection-bar strong').text()).toBe('2 seleccionados');
  });

  it('the row key may be a function', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, selectable: true, rowKey: (r: Row) => `p-${String(r.id)}` });
    await settle();
    await ionChange(checkbox(dataRows(t)[0]));
    expect(t.emitted('update:selected')).toEqual([[['p-1']]]);
  });
});

describe('data-testid hooks of the chrome', () => {
  const ROWS = Array.from({ length: 12 }, (_, i) => ({ id: `r${i + 1}`, name: `Producto ${i + 1}` }));
  const props = { columns: NAME, rows: ROWS, actions: [{ id: 'edit', label: 'Editar', icon: 'create-outline' }], searchKeys: ['name'], addable: true };
  const hooks = (t: ReturnType<typeof mountTable>) => [...t.element.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid'));
  /** A row (or card) hook: one `<prefix>-row` for every row, told apart by its key in `data-id`. */
  const row = (t: ReturnType<typeof mountTable>, key: string) =>
    [...t.element.querySelectorAll(`[data-testid="products-table-row"][data-id="${key}"]`)] as HTMLElement[];

  it('paints no hook without a prefix, nor for a blank one', async () => {
    const none = mountTable(props);
    const blank = mountTable({ ...props, testid: '   ' });
    await settle();
    expect(hooks(none)).toEqual([]);
    expect(hooks(blank)).toEqual([]);
    expect(none.element.querySelectorAll('[data-id]')).toHaveLength(0);
  });

  it('names add, primary action, search, rows, row actions and the pager — all from the prefix', async () => {
    const t = mountTable({ ...props, testid: 'products-table', primaryAction: { label: 'Import' } });
    await settle();
    expect(byTestId(t, 'products-table-add')[0].tagName).toBe('ION-BUTTON');
    expect(byTestId(t, 'products-table-primary-action')).toHaveLength(1);
    expect(byTestId(t, 'products-table-search')[0].tagName).toBe('ION-SEARCHBAR');
    expect(byTestId(t, 'products-table-row').map((el) => el.getAttribute('data-id'))).toEqual(ROWS.slice(0, 10).map((r) => r.id));
    expect(row(t, 'r1')[0].tagName).toBe('TR');
    expect(byTestId(t, 'products-table-row-r1-edit')).toHaveLength(1);
    expect(row(t, 'r11'), 'row 11 is on page 2').toHaveLength(0);
    expect(byTestId(t, 'products-table-page-prev')).toHaveLength(1);
    expect(byTestId(t, 'products-table-page-next')).toHaveLength(1);
    expect(hooks(t).filter((h) => !h?.startsWith('products-table-'))).toEqual([]);
  });

  it('each hook drives the control it names', async () => {
    const t = mountTable({ ...props, testid: 'products-table', primaryAction: { label: 'Import' } });
    await settle();
    await click(byTestId(t, 'products-table-page-next')[0]);
    expect(row(t, 'r11')).toHaveLength(1);
    expect(row(t, 'r1')).toHaveLength(0);
    await click(byTestId(t, 'products-table-page-prev')[0]);
    expect(row(t, 'r1')).toHaveLength(1);
    await click(byTestId(t, 'products-table-row-r1-edit')[0]);
    expect(t.emitted('action')).toEqual([[{ actionId: 'edit', row: ROWS[0] }]]);
    await click(byTestId(t, 'products-table-primary-action')[0]);
    expect(t.emitted('primaryAction')).toHaveLength(1);
    expect(t.emitted('add')).toBeUndefined();
    await click(byTestId(t, 'products-table-add')[0]);
    expect(t.emitted('add')).toHaveLength(1);
  });

  it('a phone names the same rows and loads the next ones at the end of the scroll', async () => {
    viewport(true);
    const t = mountTable({ ...props, testid: 'products-table' });
    await settle();
    expect(row(t, 'r1')[0].tagName).toBe('TR');
    expect(byTestId(t, 'products-table-row')).toHaveLength(10);
    expect(t.element.querySelectorAll('ion-infinite-scroll')).toHaveLength(1);
    expect(byTestId(t, 'products-table-page-next')).toHaveLength(0);
  });
});

describe('language', () => {
  it('speaks the shell locale and follows it', async () => {
    const t = mountTable({ rows: [], columns: NAME, searchable: true }, { locale: 'es' });
    await settle();
    expect(t.text()).toContain('registros');
    expect(t.text()).not.toContain('records');
  });

  it('without vue-i18n it reads the document language', async () => {
    document.documentElement.lang = 'es';
    const t = mountTable({ rows: [], columns: NAME }, { i18n: false });
    await settle();
    expect(t.text()).toContain('Sin resultados');
  });
});
