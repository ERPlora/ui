import { describe, expect, it } from 'vitest';

import {
  type RouteQuery,
  type TableQueryConfig,
  type TableQueryState,
  changeKind,
  parseQuery,
  resetPageOnChange,
  writeQuery,
} from './routeQuery';

const config: TableQueryConfig = {
  defaults: { sort: 'name', dir: 'asc', size: 25 },
  pageSizes: [10, 25, 50, 100],
  filterNames: ['status', 'date_from'],
  columnKeys: ['name', 'sku', 'price', 'status'],
  sortKeys: ['name', 'sku', 'price'],
};

const defaults: TableQueryState = {
  search: '',
  sort: 'name',
  dir: 'asc',
  filters: {},
  page: 1,
  size: 25,
  columns: {},
  expanded: null,
  open: null,
  modal: null,
};

const busy: TableQueryState = {
  search: 'blue mug',
  sort: 'price',
  dir: 'desc',
  filters: { status: 'active', date_from: 'gte:2026-01-01' },
  page: 3,
  size: 50,
  columns: { price: 'table', sku: 'row' },
  expanded: 'row-7',
  open: 'item-42',
  modal: 'record',
};

describe('parseQuery and writeQuery: a round trip through the address', () => {
  it('reads the defaults from an empty query', () => {
    expect(parseQuery({}, config)).toEqual(defaults);
  });

  it('writes nothing for the default state', () => {
    expect(writeQuery({}, defaults, config)).toEqual({});
  });

  it('writes every part of a busy state under its own name and reads it back', () => {
    const query = writeQuery({}, busy, config);
    expect(query).toEqual({
      search: 'blue mug',
      sort: 'price',
      dir: 'desc',
      status: 'active',
      date_from: 'gte:2026-01-01',
      page: '3',
      size: '50',
      columns: 'price,-sku',
      expanded: 'row-7',
      open: 'item-42',
      modal: 'record',
    });
    expect(parseQuery(query, config)).toEqual(busy);
  });

  it('keeps the order in which the person chose the columns', () => {
    const query = writeQuery({}, { ...defaults, columns: { sku: 'row', price: 'table' } }, config);
    expect(query.columns).toBe('-sku,price');
    expect(Object.keys(parseQuery(query, config).columns)).toEqual(['sku', 'price']);
  });
});

describe('writeQuery: what is left out of the address', () => {
  it('trims the search and leaves out a blank one', () => {
    expect(writeQuery({}, { ...defaults, search: '  mug  ' }, config)).toEqual({ search: 'mug' });
    expect(writeQuery({ search: 'old' }, { ...defaults, search: '   ' }, config)).toEqual({});
  });

  it('writes dir only when it differs from the default', () => {
    expect(writeQuery({}, { ...defaults, dir: 'desc' }, config)).toEqual({ dir: 'desc' });
    const descByDefault = { ...config, defaults: { ...config.defaults, dir: 'desc' as const } };
    expect(writeQuery({}, { ...defaults, dir: 'desc' }, descByDefault)).toEqual({});
    expect(writeQuery({}, { ...defaults, dir: 'asc' }, descByDefault)).toEqual({ dir: 'asc' });
  });

  it('leaves out page 1, the default size and a size that is not offered', () => {
    expect(writeQuery({ page: '4', size: '50' }, defaults, config)).toEqual({});
    expect(writeQuery({}, { ...defaults, size: 30 }, config)).toEqual({});
  });

  it('leaves out empty filters and filters the table does not declare', () => {
    const state = { ...defaults, filters: { status: '', owner: 'ana' } };
    expect(writeQuery({ status: 'active' }, state, config)).toEqual({});
  });

  it('leaves out unknown columns and the automatic choice', () => {
    expect(writeQuery({}, { ...defaults, columns: { ghost: 'table', price: 'row' } }, config)).toEqual({
      columns: '-price',
    });
    expect(writeQuery({ columns: 'price' }, defaults, config)).toEqual({});
  });
});

describe('a filter the table starts with', () => {
  const starting = { ...config, defaults: { ...config.defaults, filters: { status: 'active' } } };
  const start = parseQuery({}, starting);

  it('is there when the address says nothing, and is not written', () => {
    expect(start.filters).toEqual({ status: 'active' });
    expect(writeQuery({}, start, starting)).toEqual({});
  });

  it('is written empty once taken away, and read back as none', () => {
    const query = writeQuery({}, { ...start, filters: {} }, starting);
    expect(query).toEqual({ status: '' });
    expect(parseQuery(query, starting).filters).toEqual({});
  });

  it('gives way to the value of the address', () => {
    expect(parseQuery({ status: 'inactive' }, starting).filters).toEqual({ status: 'inactive' });
  });
});

describe('writeQuery: the parameters that are not the table’s', () => {
  it('keeps them untouched and does not change the query it was given', () => {
    const query: RouteQuery = { business: 'b-1', year: '2026', tab: 'stock', folder: null, tags: ['a', 'b'], page: '2' };
    const before = structuredClone(query);
    expect(writeQuery(query, { ...defaults, search: 'mug' }, config)).toEqual({
      business: 'b-1',
      year: '2026',
      tab: 'stock',
      folder: null,
      tags: ['a', 'b'],
      search: 'mug',
    });
    expect(query).toEqual(before);
  });

  it('replaces a table parameter that came as an array', () => {
    expect(writeQuery({ page: ['2', '3'] }, { ...defaults, page: 5 }, config)).toEqual({ page: '5' });
  });
});

describe('parseQuery: invalid values fall back to the default', () => {
  it.each(['abc', '0', '-2', '1.5', '', '01', '1e3', '99999999999999999999'])('page %j', (page) => {
    expect(parseQuery({ page }, config).page).toBe(1);
  });

  it('size only from the offered sizes', () => {
    expect(parseQuery({ size: '50' }, config).size).toBe(50);
    expect(parseQuery({ size: '30' }, config).size).toBe(25);
    expect(parseQuery({ size: 'big' }, config).size).toBe(25);
  });

  it('dir other than asc or desc', () => {
    expect(parseQuery({ dir: 'DESC' }, config).dir).toBe('asc');
    expect(parseQuery({ dir: 'sideways' }, config).dir).toBe('asc');
  });

  it('sort by a column the table does not have', () => {
    expect(parseQuery({ sort: 'sku' }, config).sort).toBe('sku');
    expect(parseQuery({ sort: 'ghost' }, config).sort).toBe('name');
  });

  it('sort by a column the table has but does not sort by', () => {
    expect(parseQuery({ sort: 'status', dir: 'desc' }, config)).toMatchObject({ sort: 'name', dir: 'desc' });
  });

  it('unknown and empty entries in columns', () => {
    expect(parseQuery({ columns: 'ghost,-price,,-,sku' }, config).columns).toEqual({ price: 'row', sku: 'table' });
    expect(parseQuery({ columns: '' }, config).columns).toEqual({});
  });

  it('filters the table does not declare stay out of the state, and empty ones too', () => {
    expect(parseQuery({ owner: 'ana', status: '', date_from: 'gte:2026-01-01' }, config).filters).toEqual({
      date_from: 'gte:2026-01-01',
    });
  });

  it('keeps a filter value as it came, spaces and operator included', () => {
    expect(parseQuery({ status: 'contains: blue ' }, config).filters).toEqual({ status: 'contains: blue ' });
  });

  it('empty or missing ids leave nothing open', () => {
    expect(parseQuery({ expanded: '', open: null, modal: undefined }, config)).toEqual(defaults);
  });

  it('every parameter that came as an array', () => {
    const arrays: RouteQuery = {
      search: ['a', 'b'],
      sort: ['price'],
      dir: ['desc'],
      status: ['active'],
      page: ['2'],
      size: ['50'],
      columns: ['price'],
      expanded: ['row-1'],
      open: ['item-1'],
      modal: ['record'],
    };
    expect(parseQuery(arrays, config)).toEqual(defaults);
  });

  it('trims the search', () => {
    expect(parseQuery({ search: '  mug ' }, config).search).toBe('mug');
  });
});

describe('two tables on one route and a screen’s own open parameter', () => {
  const slots: TableQueryConfig = { ...config, key: 'slots' };

  it('prefixes every parameter with the table key', () => {
    const query = writeQuery({}, { ...defaults, page: 2, filters: { status: 'free' }, open: 'slot-1' }, slots);
    expect(query).toEqual({ 'slots.page': '2', 'slots.status': 'free', 'slots.open': 'slot-1' });
    expect(parseQuery(query, slots)).toMatchObject({ page: 2, filters: { status: 'free' }, open: 'slot-1' });
  });

  it('leaves the other table’s parameters alone', () => {
    const query = writeQuery({ page: '4', status: 'active' }, { ...defaults, page: 2 }, slots);
    expect(query).toEqual({ page: '4', status: 'active', 'slots.page': '2' });
    expect(parseQuery(query, config)).toMatchObject({ page: 4, filters: { status: 'active' } });
    expect(parseQuery(query, slots)).toMatchObject({ page: 2, filters: {} });
  });

  it('opens a record with the screen’s own parameter and ignores the plain one', () => {
    const inbox: TableQueryConfig = { ...config, openParam: 'conversation' };
    expect(parseQuery({ conversation: 'c-9', open: 'x' }, inbox).open).toBe('c-9');
    expect(writeQuery({ open: 'x' }, { ...defaults, open: 'c-9' }, inbox)).toEqual({ open: 'x', conversation: 'c-9' });
  });
});

describe('a filter named like a table parameter', () => {
  const reserved = ['search', 'sort', 'dir', 'page', 'size', 'columns', 'expanded', 'open', 'modal'];

  it.each(reserved)('%s is refused with a clear error', (name) => {
    const clash = { ...config, filterNames: ['status', name] };
    const message = `DataTable query: the filter "${name}" uses a reserved parameter name`;
    expect(() => parseQuery({}, clash)).toThrow(message);
    expect(() => writeQuery({}, defaults, clash)).toThrow(message);
  });

  it('the screen’s own open parameter is reserved too', () => {
    const clash = { ...config, openParam: 'conversation', filterNames: ['conversation'] };
    expect(() => parseQuery({}, clash)).toThrow('the filter "conversation" uses a reserved parameter name');
  });
});

describe('changeKind: a new history entry or a replaced one', () => {
  it.each([
    ['opening a record', { open: 'item-1' }],
    ['opening a modal', { modal: 'columns' }],
  ])('%s adds an entry', (_, change) => {
    expect(changeKind(defaults, { ...defaults, ...change })).toBe('push');
    expect(changeKind({ ...defaults, ...change }, defaults)).toBe('push');
  });

  it.each([
    ['searching', { search: 'mug' }],
    ['sorting', { sort: 'price', dir: 'desc' as const }],
    ['filtering', { filters: { status: 'active' } }],
    ['paging', { page: 2 }],
    ['changing the page size', { size: 50 }],
    ['choosing columns', { columns: { sku: 'row' as const } }],
    ['opening a row', { expanded: 'row-1' }],
    ['nothing', {}],
  ])('%s replaces the entry', (_, change) => {
    expect(changeKind(defaults, { ...defaults, ...change })).toBe('replace');
  });

  it('closing a row replaces the entry too', () => {
    expect(changeKind({ ...defaults, expanded: 'row-1' }, defaults)).toBe('replace');
  });

  it('adds an entry when a record opens on a later page', () => {
    expect(changeKind(defaults, { ...defaults, page: 2, open: 'item-1' })).toBe('push');
  });
});

describe('resetPageOnChange: a narrower list starts again at page 1', () => {
  const onPage3 = { ...defaults, page: 3 };

  it.each([
    ['the search', { search: 'mug' }],
    ['the sort column', { sort: 'price' }],
    ['the sort direction', { dir: 'desc' as const }],
    ['a filter', { filters: { status: 'active' } }],
    ['the page size', { size: 50 }],
  ])('back to page 1 when %s changes', (_, change) => {
    expect(resetPageOnChange(onPage3, { ...onPage3, ...change })).toEqual({ ...onPage3, ...change, page: 1 });
  });

  it.each([
    ['the columns', { columns: { sku: 'row' as const } }],
    ['the open row', { expanded: 'row-1' }],
    ['the open record', { open: 'item-1' }],
    ['the modal', { modal: 'filters' }],
    ['spaces around the search', { search: '  ' }],
    ['an emptied filter that was already empty', { filters: { status: '' } }],
  ])('keeps the page when only %s changes', (_, change) => {
    expect(resetPageOnChange(onPage3, { ...onPage3, ...change }).page).toBe(3);
  });

  it('keeps the page the person moved to', () => {
    expect(resetPageOnChange(onPage3, { ...onPage3, page: 4 }).page).toBe(4);
  });
});
