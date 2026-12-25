// The list tools of the table's toolbar: «Download» with the project's `exportList`, «Import», and the project's pieces,
// where they sit in the three sizes.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, effectScope, h, markRaw, shallowRef } from 'vue';

import { SHELL_CONFIG_KEY, type ShellChrome } from '../../shell/shell-config';
import { useServerTable } from '../ServerTable/serverTable';
import { clearLayout, layOutBox } from '../../testing/dataTable';
import { click, clearPage, mountTable, settle } from './__tests__/harness';
import { toolbarSource } from './__tests__/part-sources';
import type { BarLayout } from './toolsFit';
import type { DataTableColumn } from './types';

/** The toolbar's row as the browser would lay it out (happy-dom lays nothing out); unknown by default. */
const measured = vi.hoisted(() => ({ layout: null as BarLayout | null }));
vi.mock('./toolsFit', async (original) => ({ ...(await original<typeof import('./toolsFit')>()), barLayout: () => measured.layout }));

afterEach(() => {
  measured.layout = null;
  clearLayout();
  clearPage();
});

type Row = Record<string, unknown>;
const QUERY = { operation: 'sale.sale.list', params: { status: 'paid' } };
const ROWS = [{ id: '1', number: 'T-1', status: 'paid', notes: 'Window table' }];
const COLUMNS: DataTableColumn<Row>[] = [
  { key: 'number', label: 'Number' },
  { key: 'status', label: 'Status', filter: { type: 'select', options: [{ value: 'paid', label: 'Paid' }] } },
  { key: 'notes', label: 'Notes', priority: 20 },
];
const Analyze = markRaw(
  defineComponent({
    name: 'AnalyzePiece',
    props: {
      listQuery: { type: Object, required: true },
      title: { type: String, required: true },
      filterColumns: { type: Array, required: true },
      filters: { type: Object, required: true },
    },
    setup: () => () => h('span', { class: 'analyze-piece' }),
  }),
);

function shell(chrome: ShellChrome) {
  return { [SHELL_CONFIG_KEY]: { homePath: '/', chrome } };
}

function mountList(props: Record<string, unknown> = {}, chrome: ShellChrome = { exportList: vi.fn().mockResolvedValue(undefined) }) {
  return mountTable(
    { rows: ROWS, columns: COLUMNS, title: 'Sales', table: { listQuery: shallowRef(QUERY) }, testid: 'sales', ...props },
    { provide: shell(chrome), attachTo: document.body },
  );
}

const hook = (id: string): HTMLElement | null => document.querySelector(`[data-testid="sales-${id}"]`);
const barChildren = (): Element[] => [...(document.querySelector('.data-table__bar-main')?.children ?? [])];

describe('a table with its list query', () => {
  it('offers «Download» when the project writes lists, and hands it every column, those under the row too', async () => {
    layOutBox(200);
    const exportList = vi.fn().mockResolvedValue(undefined);
    mountList({ filters: { status: 'paid' } }, { exportList });
    await settle();
    await click(hook('download'));
    await click(hook('download-xlsx'));
    expect(exportList).toHaveBeenCalledWith({
      operation: 'sale.sale.list',
      params: { status: 'paid' },
      format: 'xlsx',
      title: 'Sales',
      columns: [
        { key: 'number', label: 'Number' },
        { key: 'status', label: 'Status', options: { paid: 'Paid' } },
        { key: 'notes', label: 'Notes' },
      ],
      filterColumns: [COLUMNS[1]],
      filters: { status: 'paid' },
    });
  });

  it('downloads what its server table asks now: the search, sort and filters the page changed after it showed', async () => {
    layOutBox(200);
    const exportList = vi.fn().mockResolvedValue(undefined);
    const table = effectScope().run(() => useServerTable({ operation: 'sale.sale.list', sort: 'number', filters: () => ({ status: 'paid' }) }))!;
    mountList({ table }, { exportList });
    await settle();
    table.search.value = 'T-1';
    table.setSort({ sort: 'number', dir: 'desc' });
    await settle();
    await click(hook('download'));
    await click(hook('download-csv'));
    expect(exportList).toHaveBeenCalledWith(expect.objectContaining({ operation: 'sale.sale.list', params: { status: 'paid', search: 'T-1', sort: '-number' } }));
  });

  it('offers nothing of its list without its query, nor «Download» without the project’s exportList', async () => {
    const chrome = shell({ exportList: vi.fn(), tableTools: () => [Analyze] });
    mountTable({ rows: ROWS, columns: COLUMNS, title: 'Sales', testid: 'sales' }, { provide: chrome, attachTo: document.body });
    await settle();
    expect(hook('download')).toBeNull();
    expect(document.querySelector('.analyze-piece')).toBeNull();
    clearPage();
    mountList({ table: { listQuery: shallowRef(undefined) } }, { exportList: vi.fn(), tableTools: () => [Analyze] });
    await settle();
    expect(hook('download')).toBeNull();
    expect(document.querySelector('.analyze-piece')).toBeNull();
    clearPage();
    mountList({}, {});
    await settle();
    expect(hook('download')).toBeNull();
  });

  it('a list whose only tool is «Download» still has its toolbar', async () => {
    mountList({ title: '', columnPicker: false, pageSizeOptions: [] });
    await settle();
    expect(hook('download')).not.toBeNull();
  });

  it('mounts the project’s pieces with its query, its title and its filters as applied', async () => {
    const t = mountList({ filters: { status: 'paid' } }, { tableTools: () => [Analyze] });
    await settle();
    expect(t.findComponent(Analyze).props()).toEqual({ listQuery: QUERY, title: 'Sales', filterColumns: [COLUMNS[1]], filters: { status: 'paid' } });
  });

  it('its tools also get the filters the screen sets outside it, which paint no control of their own', async () => {
    layOutBox(200);
    const exportList = vi.fn().mockResolvedValue(undefined);
    const zone = { key: 'zone', label: 'Zone', type: 'select' as const, options: [{ value: 'z-1', label: 'Terrace' }] };
    const table = { listQuery: shallowRef({ operation: 'sale.sale.list', params: { zone: 'z-1' } }) };
    const t = mountList({ columns: [{ key: 'number', label: 'Number' }], table, screenFilters: [zone] }, { exportList, tableTools: () => [Analyze] });
    await settle();
    const said = { filterColumns: [{ key: 'zone', label: 'Zone', filter: zone }], filters: { zone: 'z-1' } };
    expect(t.findComponent(Analyze).props()).toMatchObject(said);
    expect(hook('filters-toggle')).toBeNull();
    await click(hook('download'));
    await click(hook('download-pdf'));
    expect(exportList).toHaveBeenCalledWith(expect.objectContaining(said));
  });

  it('hands the page the file picked in «Import»', async () => {
    const t = mountList({ importable: true });
    await settle();
    const input = hook('import-file') as HTMLInputElement;
    const file = new File(['a'], 'products.csv');
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
    await settle();
    expect(t.emitted('import')).toEqual([[file]]);
  });
});

describe('where the list tools sit', () => {
  const chrome = (): ShellChrome => ({ exportList: vi.fn().mockResolvedValue(undefined), tableTools: () => [Analyze] });

  it('on a desk (1280): each its own button, after the funnel and before «+»', async () => {
    layOutBox(1000, 1280);
    mountList({ addable: true, importable: true }, chrome());
    await settle();
    const tools = barChildren().findIndex((el) => el.classList.contains('data-table__list-tools'));
    const add = barChildren().findIndex((el) => el.classList.contains('data-table__add-button'));
    const columns = barChildren().findIndex((el) => el.classList.contains('data-table__columns-button'));
    expect(columns).toBeLessThan(tools);
    expect(tools).toBe(add - 1);
    expect(hook('download')).not.toBeNull();
    expect(hook('import')).not.toBeNull();
    expect(hook('list-actions')).toBeNull();
  });

  it('on a tablet (820): each its own button too', async () => {
    layOutBox(760, 820);
    mountList({ importable: true }, chrome());
    await settle();
    expect(hook('download')).not.toBeNull();
    expect(hook('list-actions')).toBeNull();
  });

  it('on a phone (390): more than one fold into «List actions»; one alone keeps its button', async () => {
    layOutBox(356, 390);
    mountList({ importable: true }, chrome());
    await settle();
    expect(hook('list-actions')).not.toBeNull();
    expect(hook('download')).toBeNull();
    expect(document.querySelector('.analyze-piece')).toBeNull();
    clearPage();
    mountList();
    await settle();
    expect(hook('download')).not.toBeNull();
    expect(hook('list-actions')).toBeNull();
  });

  it('at any width, fold into «List actions» when each its own button would push the row onto one more line', async () => {
    layOutBox(1000, 1280);
    // Title, search, a page's select, columns, rows, funnel, the tools and «+»: room for one tool button, not three.
    measured.layout = { width: 80 + 352 + 130 + 44 + 88 + 44 + 44 + 44 + 7 * 8, gap: 8, items: [80, 352, 130, 44, 88, 44, null, 44] };
    const t = mountList({ addable: true, importable: true }, chrome());
    await settle();
    expect(hook('list-actions')).not.toBeNull();
    expect(hook('download')).toBeNull();
    // A wider box makes room: each tool takes its button again.
    measured.layout = { ...measured.layout, width: measured.layout.width + 2 * 52 };
    await t.setProps({ title: 'Sales today' });
    await settle();
    expect(hook('download')).not.toBeNull();
    expect(hook('list-actions')).toBeNull();
  });

  it('up to 1024 px, at the end of the title’s line, which has room, so the line of the controls does not grow', () => {
    const style = toolbarSource.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '';
    const narrow = style.match(/@media \(max-width: 1024px\) \{([^@]*?)\n\}/)?.[1] ?? '';
    // The title and the tools keep their place; everything else moves after them, to the next lines.
    expect(narrow).toMatch(/\.data-table__bar-main--titled > :not\(\.data-table__title-wrap, \.data-table__list-tools\) \{ order: 1; \}/);
  });

  it('up to 1024 px, the title gives up width down to its longest word, never less: what does not fit beside it wraps', () => {
    const style = toolbarSource.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? '';
    const narrow = style.match(/@media \(max-width: 1024px\) \{([^@]*?)\n\}/)?.[1] ?? '';
    // Without a search box on its own line (Billing › Orders), a page's select fit beside a title squeezed under its
    // word, and «Download» was painted over it.
    expect(narrow).toMatch(/\.data-table__bar-main--titled > \.data-table__title-wrap \{ flex: 1 1 0; min-width: min-content; \}/);
  });

  it('marks the bar whose title takes the tools, and only that one', async () => {
    mountList();
    await settle();
    expect(document.querySelector('.data-table__bar-main--titled')).not.toBeNull();
    clearPage();
    mountList({ title: '' });
    await settle();
    expect(document.querySelector('.data-table__bar-main--titled')).toBeNull();
  });
});
