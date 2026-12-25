import { describe, expect, it } from 'vitest';

import { exportColumns, exportRequest, filtersOfTheList, toolCount } from './listTools';
import type { DataTableColumn, DataTableFilterField } from './types';

type Row = Record<string, unknown>;

const STATUS: DataTableColumn<Row> = {
  key: 'status',
  label: 'Status',
  format: (value) => (value === 'paid' ? 'Paid' : 'Open'),
  filter: { type: 'select', options: [{ value: 'paid', label: 'Paid' }, { value: 'open', label: 'Open' }] },
};

describe('the columns a download writes', () => {
  it('are the table’s columns in their order, each with its header as the person reads it', () => {
    const columns: DataTableColumn<Row>[] = [{ key: 'name', label: 'Nombre' }, { key: 'total', label: 'Total', align: 'right' }];
    expect(exportColumns(columns)).toEqual([
      { key: 'name', label: 'Nombre' },
      { key: 'total', label: 'Total' },
    ]);
  });

  it('include the ones that wait under the row', () => {
    const columns: DataTableColumn<Row>[] = [{ key: 'name', label: 'Name' }, { key: 'notes', label: 'Notes', hidden: true }];
    expect(exportColumns(columns).map((column) => column.key)).toEqual(['name', 'notes']);
  });

  it('leave out a column of controls', () => {
    const columns: DataTableColumn<Row>[] = [{ key: 'name', label: 'Name' }, { key: 'buttons', label: 'Do', cellType: 'actions' }];
    expect(exportColumns(columns).map((column) => column.key)).toEqual(['name']);
  });

  it('carry the text of each value of a closed list, from the options of the column’s filter', () => {
    expect(exportColumns([STATUS])).toEqual([{ key: 'status', label: 'Status', options: { paid: 'Paid', open: 'Open' } }]);
  });

  it('carry no texts for a filter that is not a closed list', () => {
    const column: DataTableColumn<Row> = { key: 'name', label: 'Name', filter: { type: 'text' } };
    const empty: DataTableColumn<Row> = { key: 'kind', label: 'Kind', filter: { type: 'select' } };
    expect(exportColumns([column, empty])).toEqual([{ key: 'name', label: 'Name' }, { key: 'kind', label: 'Kind' }]);
  });

  it('carry the texts a closed list without a filter names for its values', () => {
    const column: DataTableColumn<Row> = {
      key: 'environment',
      label: 'Environment',
      format: (value) => (value === 'testing' ? 'Testing' : 'Production'),
      exportOptions: [{ value: 'testing', label: 'Testing' }, { value: 'production', label: 'Production' }],
    };
    expect(exportColumns([column])).toEqual([
      { key: 'environment', label: 'Environment', options: { testing: 'Testing', production: 'Production' } },
    ]);
  });

  it('carry the texts a column names for the download over those of its filter', () => {
    const column: DataTableColumn<Row> = { ...STATUS, exportOptions: [{ value: 'paid', label: 'Paid on time' }] };
    expect(exportColumns([column])[0].options).toEqual({ paid: 'Paid on time' });
  });

  it('carry the words a column shows for an empty value', () => {
    const column: DataTableColumn<Row> = { key: 'customer', label: 'Customer', exportOptions: [{ value: '', label: 'Unassigned' }] };
    expect(exportColumns([column])).toEqual([{ key: 'customer', label: 'Customer', options: { '': 'Unassigned' } }]);
  });

  it('write the field a column names when its key is not one of the row', () => {
    const column: DataTableColumn<Row> = { key: 'customer', label: 'Customer', exportKey: 'customer_name' };
    expect(exportColumns([column])).toEqual([{ key: 'customer_name', label: 'Customer' }]);
  });
});

describe('the request of a download', () => {
  it('is the list’s query, the format, the table’s title, its columns and its filters as the person set them', () => {
    const query = { operation: 'sale.sale.list', params: { status: 'paid', search: 'ana', sort: 'date' } };
    const table = { title: 'Sales', columns: [STATUS], filterColumns: [STATUS], filters: { status: 'paid' } };
    expect(exportRequest(query, 'pdf', table)).toEqual({
      operation: 'sale.sale.list',
      params: { status: 'paid', search: 'ana', sort: 'date' },
      format: 'pdf',
      title: 'Sales',
      columns: [{ key: 'status', label: 'Status', options: { paid: 'Paid', open: 'Open' } }],
      filterColumns: [STATUS],
      filters: { status: 'paid' },
    });
  });

  it('does not share the page’s parameters: what the page changes later is not what was asked for', () => {
    const params = { status: 'paid' };
    const request = exportRequest({ operation: 'sale.sale.list', params }, 'csv', { title: '', columns: [], filterColumns: [], filters: {} });
    params.status = 'open';
    expect(request.params).toEqual({ status: 'paid' });
  });
});

describe('the filters its tools say of a list', () => {
  const PERSON: DataTableFilterField = { key: 'member_id', label: 'Person', type: 'lookup', load: async () => [], selected: { value: 'p-1', label: 'Ana' } };
  const DAYS: DataTableFilterField = { key: 'days', label: 'Days', type: 'daterange', keys: ['date_from', 'date_to'] };
  const own = { filterColumns: [STATUS], filters: { status: 'paid' } };

  it('are the table’s own, untouched, when the screen has none outside it', () => {
    expect(filtersOfTheList(own, undefined, { status: 'paid', view: 'mine' })).toEqual(own);
  });

  it('go on with those the screen sets outside it, each with the value the list is asked with', () => {
    const said = filtersOfTheList(own, [PERSON, DAYS], { status: 'paid', member_id: 'p-1', date_from: '2026-12-01', date_to: '2026-12-31', view: 'mine' });
    expect(said.filterColumns).toEqual([STATUS, { key: 'member_id', label: 'Person', filter: PERSON }, { key: 'days', label: 'Days', filter: DAYS }]);
    expect(said.filters).toEqual({ status: 'paid', member_id: 'p-1', date_from: '2026-12-01', date_to: '2026-12-31' });
  });

  it('leave out one the list is not asked with, and write a yes or a no as a filter does', () => {
    const paused: DataTableFilterField = { key: 'paused', label: 'Paused', type: 'boolean' };
    expect(filtersOfTheList(own, [PERSON, paused], { member_id: undefined, paused: false }).filters).toEqual({ status: 'paid', paused: 'false' });
    expect(filtersOfTheList(own, [PERSON, paused], { member_id: '', paused: null }).filters).toEqual({ status: 'paid' });
  });

  it('name once a filter the table offers too, with the value the list is asked with', () => {
    const dated: DataTableColumn<Row> = { key: 'date', label: 'Date', filter: { type: 'daterange' } };
    const said = filtersOfTheList({ filterColumns: [dated], filters: {} }, [{ ...DAYS, key: 'date', keys: undefined }], { date_from: '2026-12-01', date_to: '2026-12-07' });
    expect(said).toEqual({ filterColumns: [dated], filters: { date_from: '2026-12-01', date_to: '2026-12-07' } });
  });
});

describe('the tools a toolbar offers on its list', () => {
  const base = { pieces: [], title: '', columns: [], filterColumns: [], filters: {}, importable: false, importing: false };
  const piece = { name: 'Analyze', render: () => null };

  it('count the download (a list query and the project’s exportList), the import and each piece', () => {
    const exportList = async (): Promise<void> => {};
    expect(toolCount(base)).toBe(0);
    expect(toolCount({ ...base, listQuery: { operation: 'a.b.list', params: {} } })).toBe(0);
    expect(toolCount({ ...base, listQuery: { operation: 'a.b.list', params: {} }, exportList })).toBe(1);
    expect(toolCount({ ...base, exportList })).toBe(0);
    expect(toolCount({ ...base, importable: true, pieces: [piece, piece] })).toBe(3);
  });
});
