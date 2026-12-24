import { afterEach, describe, expect, it } from 'vitest';

import Table from './DataTable.vue';
import { DATA_TABLE_DEFAULTS } from './props';
import { clearPage, mountTable, NAME, PEOPLE, type Table as Mounted } from './__tests__/harness';

/** The compiled component: what Vue reads to tell a prop or an event from an attribute. */
const DataTable = Table as unknown as { props: Record<string, unknown>; emits: string[] };
const UNSET = [
  'emptyMessage',
  'noMatchesMessage',
  'error',
  'searchPlaceholder',
  'search',
  'filters',
  'filterFields',
  'screenFilters',
  'filterErrors',
  'pageSize',
  'page',
  'sort',
  'labels',
  'primaryAction',
  'columnChoice',
  'expanded',
  'selected',
  'entityLabel',
  'table',
  'testid',
];
const propsOf = (t: Mounted) => t.props() as Record<string, unknown>;
const SWITCHES = ['loading', 'searchable', 'serverSide', 'addable', 'hideToolbarWhenEmpty', 'fill', 'rowClickable', 'selectable', 'importable', 'importing'];
/** What the table gave up with its card view and its old width ladder: none of it comes back. */
const GONE_PROPS = ['views', 'defaultView', 'cardTitle', 'cardTitleColumn', 'cardIcon', 'cardBreakpoint', 'filterable'];
const GONE_EVENTS = ['viewChange', 'columnsChange'];

describe('what the DataTable declares', () => {
  afterEach(clearPage);

  it('a page that only hands columns and rows gets these values', () => {
    const t = mountTable({ columns: NAME, rows: PEOPLE });
    expect(t.props()).toMatchObject({
      rowKey: 'id',
      pageSizeOptions: [10, 25, 50, 100],
      pageSizeChooser: true,
      searchKeys: [],
      total: 0,
      sortDir: 'asc',
      actions: [],
      maxInlineActions: 2,
      columnPicker: true,
      title: '',
    });
    expect(UNSET.filter((name) => propsOf(t)[name] !== undefined)).toEqual([]);
  });

  it('every default it carries is one of its props', () => {
    expect(Object.keys(DATA_TABLE_DEFAULTS).filter((name) => !(name in DataTable.props))).toEqual([]);
  });

  it('its switches read like HTML attributes: written alone they are on, left out they are off', () => {
    const on = mountTable({ columns: NAME, rows: PEOPLE, ...Object.fromEntries(SWITCHES.map((name) => [name, ''])) });
    const off = mountTable({ columns: NAME, rows: PEOPLE });
    for (const name of SWITCHES) expect([name, propsOf(on)[name]]).toEqual([name, true]);
    for (const name of SWITCHES) expect([name, propsOf(off)[name]]).toEqual([name, false]);
  });

  it('a listener of each of its events is an event of the table, never an attribute of its box', () => {
    expect(DataTable.emits).toEqual([
      'rowClick',
      'action',
      'sortChange',
      'pageChange',
      'loadMore',
      'toggle',
      'pageSizeChange',
      'update:search',
      'update:filters',
      'filtersChange',
      'update:selected',
      'update:columnChoice',
      'update:expanded',
      'update:record',
      'add',
      'primaryAction',
      'retry',
      'import',
      'filesDrop',
    ]);
  });

  it('a phone never pages a server query: no prop gives it a longest window', () => {
    expect('maxWindow' in DataTable.props).toBe(false);
  });

  it('none of what went with the card view comes back as a prop or an event', () => {
    expect(GONE_PROPS.filter((name) => name in DataTable.props)).toEqual([]);
    expect(GONE_EVENTS.filter((name) => DataTable.emits.includes(name))).toEqual([]);
  });

  it('takes the list query from the table it shows, never as a query of its own', () => {
    expect(['table' in DataTable.props, 'listQuery' in DataTable.props]).toEqual([true, false]);
  });
});
