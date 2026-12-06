import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { base, change, COLUMNS, control, ids, pick, ROWS, typeIn } from './__tests__/filter-table';
import { byTestId, click, mountTable, settle, text, type, viewport } from './__tests__/harness';

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

type Mounted = ReturnType<typeof mountTable>;
const funnel = (t: Mounted) => byTestId(t, 'rules-filters-toggle')[0] as HTMLElement | undefined;
const openPanel = (t: Mounted) => click(funnel(t));
const apply = (t: Mounted) => click(byTestId(t, 'rules-filters-apply')[0]);
/** A table on the page, as the panel needs for its focus. */
const onPage = (props: Record<string, unknown>) => mountTable(props, { attachTo: document.body });

describe('the column filters live behind the funnel', () => {
  it('there is no row of filter controls under the toolbar, only the funnel, in every size', async () => {
    for (const phone of [false, true]) {
      viewport(phone);
      const t = mountTable(base);
      await settle();
      expect(byTestId(t, 'rules-filters')).toHaveLength(0);
      expect(t.element.querySelector('.data-table__bar .data-table__filter-button')).not.toBeNull();
    }
  });

  it('no filtered column, no funnel (and no toolbar of its own)', async () => {
    const t = mountTable({ rows: ROWS, columns: [{ key: 'name', label: 'Name' }], testid: 'rules', columnPicker: false, pageSizeOptions: [] });
    await settle();
    expect(funnel(t)).toBeUndefined();
    expect(t.find('.data-table__bar').exists()).toBe(false);
  });

  it('a filtered column is enough for the toolbar to exist', async () => {
    const t = mountTable({ rows: ROWS, columns: [COLUMNS[0]], testid: 'rules', columnPicker: false, pageSizeOptions: [] });
    await settle();
    expect(t.find('.data-table__bar .data-table__filter-button').exists()).toBe(true);
  });
});

describe('client mode filters the rows', () => {
  it('free text by «contains» (Ana finds Ana García and Luis Ana)', async () => {
    const t = onPage(base);
    await settle();
    await openPanel(t);
    await typeIn(control(t, 'name'), 'ana');
    await apply(t);
    expect(ids(t)).toEqual(['1', '2']);
    expect(t.emitted('update:filters')).toEqual([[{ name: 'ana' }]]);
    expect(t.emitted('filtersChange')).toBeUndefined();
  });

  it('a closed domain by equality, and «All» lifts it', async () => {
    const t = onPage(base);
    await settle();
    await openPanel(t);
    await change(control(t, 'status'), 'active');
    await apply(t);
    expect(ids(t)).toEqual(['1', '3']);
    await openPanel(t);
    await change(control(t, 'status'), '');
    await apply(t);
    expect(ids(t)).toEqual(['1', '2', '3']);
    expect(t.emitted('update:filters')).toEqual([[{ status: 'active' }], [{}]]);
  });

  it('a range and a day, together with the others (AND) and with the search', async () => {
    const t = onPage({ ...base, searchKeys: ['name'] });
    await settle();
    await openPanel(t);
    await typeIn(control(t, 'rate_from'), '5');
    await pick(t, 'day', '2026-10-14');
    await apply(t);
    expect(ids(t)).toEqual(['1']);
    await type(t, 'marta');
    expect(ids(t)).toEqual([]);
    expect(text(t.element.querySelector('.data-table__empty'))).toContain('No results match your search or filters');
  });

  it('goes back to the first page when a filter changes', async () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1), name: `Row ${i + 1}`, status: i % 2 ? 'active' : 'inactive', rate: i, day: '2026-10-14', note: '' }));
    const t = onPage({ ...base, rows: many, pageSizeOptions: [10] });
    await settle();
    await click(t.element.querySelector('[data-testid="rules-page-next"]'));
    expect(ids(t)[0]).toBe('11');
    await openPanel(t);
    await change(control(t, 'status'), 'active');
    await apply(t);
    expect(ids(t)[0]).toBe('2');
  });

  it('`v-model:filters`: the parent’s filters filter the rows and are what the panel shows', async () => {
    const t = onPage({ ...base, filters: { status: 'inactive', rate_to: '15' } });
    await settle();
    expect(ids(t)).toEqual(['2']);
    expect(text(byTestId(t, 'rules-filters-count')[0])).toBe('2');
    await openPanel(t);
    expect([control(t, 'status').value, control(t, 'rate_to').value]).toEqual(['inactive', '15']);
    await t.setProps({ filters: {} });
    await settle();
    expect(ids(t)).toEqual(['1', '2', '3']);
    expect(control(t, 'status').value).toBe('');
  });

  it('«Show all» of a list emptied by its filters drops the search and the filters', async () => {
    const t = mountTable({ ...base, searchKeys: ['name'], filters: { status: 'inactive' } });
    await settle();
    await type(t, 'marta');
    expect(ids(t)).toEqual([]);
    await click(byTestId(t, 'rules-show-all')[0]);
    expect(ids(t)).toEqual(['1', '2', '3']);
    expect(t.emitted('update:filters')?.at(-1)).toEqual([{}]);
  });
});

describe('server mode asks for the filtered rows', () => {
  const server = { ...base, serverSide: true, total: 3, pageSizeOptions: [10] };

  it('emits filtersChange with every active filter by name once applied, and never filters `rows` itself', async () => {
    const t = onPage(server);
    await settle();
    await openPanel(t);
    await change(control(t, 'status'), 'active');
    await typeIn(control(t, 'rate_from'), '5');
    await typeIn(control(t, 'name'), '  ');
    await apply(t);
    expect(t.emitted('filtersChange')).toEqual([[{ status: 'active', rate_from: '5' }]]);
    expect(t.emitted('update:filters')).toHaveLength(1);
    expect(ids(t)).toEqual(['1', '2', '3']);
    await openPanel(t);
    await click(byTestId(t, 'rules-filters-clear')[0]);
    expect(t.emitted('filtersChange')?.at(-1)).toEqual([{}]);
  });

  it('with no filter and no record at all, hideToolbarWhenEmpty still paints the empty state alone', async () => {
    const t = mountTable({ ...server, rows: [], total: 0, hideToolbarWhenEmpty: true });
    await settle();
    expect(funnel(t)).toBeUndefined();
    expect(t.find('.data-table__bar').exists()).toBe(false);
  });
});

// A range's two ends only say «From» / «To»: the panel titles each range with its column, so two ranges in one list
// (an invoice's Total and Date) do not read the same.
describe('a range says its column on screen', () => {
  const RANGES = [
    { key: 'order', label: 'Order', filter: { type: 'text' } },
    { key: 'total', label: 'Total', filter: { type: 'range', amount: true } },
    { key: 'issued', label: 'Issued', filter: { type: 'daterange' } },
  ];
  const ranges = { rows: [], columns: RANGES, testid: 'rules', pageSizeOptions: [] };
  const group = (t: Mounted, end: string) => control(t, end).closest('[role="group"]') as HTMLElement;
  const hint = (t: Mounted, end: string) => (control(t, end) as HTMLElement & { placeholder?: string }).placeholder;
  /** The visible text of a range's group (its ends are boxes with no text of their own, or day fields around one). */
  const heading = (t: Mounted, end: string) =>
    [...group(t, end).children].filter((child) => child.localName !== 'ion-input' && !child.querySelector('ion-input'));

  it('the panel keeps its column title once, «From» / «To» in its ends, and the group is named by its column', async () => {
    const t = onPage(ranges);
    await settle();
    await openPanel(t);
    for (const [column, from, to] of [['Total', 'total_from', 'total_to'], ['Issued', 'issued_from', 'issued_to']]) {
      expect(text(group(t, from))).toBe(column);
      expect(group(t, from).getAttribute('aria-label')).toBe(column);
      expect(heading(t, from).filter((child) => text(child).includes(column))).toHaveLength(1);
      // A number's ends read it as their placeholder; a day field's, as its label.
      const said = (end: string) => hint(t, end) ?? (control(t, end) as HTMLElement & { label?: string }).label;
      expect([said(from), said(to)]).toEqual(['From', 'To']);
    }
  });
});
