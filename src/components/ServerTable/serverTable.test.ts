import { describe, expect, expectTypeOf, it } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import { tablePaging, useServerTable, useTablePages, windowsOf } from './serverTable';

function setup(options: Parameters<typeof useServerTable>[0] = { sort: 'name' }) {
  const scope = effectScope();
  const table = scope.run(() => useServerTable(options))!;
  return { table, scope };
}

describe('useServerTable', () => {
  it('starts on the first page of 50, sorted as asked, with no search', () => {
    const { table } = setup({ sort: 'name' });
    expect(table.params.value).toEqual({ sort: 'name', limit: 50, offset: 0 });
    expect([table.sort.value, table.dir.value, table.page.value, table.filtered.value]).toEqual(['name', 'asc', 0, false]);
  });

  it('types the sort of its query as the list read takes it, and refuses a first sort the read does not take', () => {
    type Sort = 'name' | '-name' | 'price' | '-price';
    const scope = effectScope();
    const typed = scope.run(() => useServerTable<Sort>({ sort: '-price' }))!;
    expectTypeOf(typed.query.value.sort).toEqualTypeOf<Sort>();
    expect(typed.query.value).toEqual({ sort: '-price' });
    // @ts-expect-error «stock» is not a sort of this list read
    scope.run(() => useServerTable<Sort>({ sort: 'stock' }));
    const untyped = scope.run(() => useServerTable({ sort: 'name' }))!;
    expectTypeOf(untyped.query.value.sort).toEqualTypeOf<string>();
  });

  it('takes the first page size it is given', () => {
    const { table } = setup({ sort: 'name', pageSize: 25 });
    expect(table.params.value).toEqual({ sort: 'name', limit: 25, offset: 0 });
  });

  it('reads a descending first sort from its «-»', () => {
    const { table } = setup({ sort: '-start_date' });
    expect([table.sort.value, table.dir.value]).toEqual(['start_date', 'desc']);
    expect(table.params.value.sort).toBe('-start_date');
  });

  it('sends a descending sort with a leading «-», and goes back to the first page', () => {
    const { table } = setup();
    table.goToPage(2);
    table.setSort({ sort: 'email', dir: 'desc' });
    expect(table.params.value).toEqual({ sort: '-email', limit: 50, offset: 0 });
    table.setSort({ sort: 'email', dir: 'asc' });
    expect(table.params.value.sort).toBe('email');
  });

  it('sends the column and its direction apart to a list read that takes them so', () => {
    const { table } = setup({ sort: '-booked_at', sortForm: 'split' });
    expect([table.sort.value, table.dir.value]).toEqual(['booked_at', 'desc']);
    expect(table.params.value).toEqual({ sort: 'booked_at', dir: 'desc', limit: 50, offset: 0 });
    table.goToPage(1);
    table.search.value = 'ana';
    table.setSort({ sort: 'name', dir: 'asc' });
    expect(table.params.value).toEqual({ search: 'ana', sort: 'name', dir: 'asc', limit: 50, offset: 0 });
    expect(table.query.value).toEqual({ search: 'ana', sort: 'name', dir: 'asc' });
  });

  it('cuts the search to the longest the list read takes; with no such limit it sends it whole', () => {
    const cut = setup({ sort: 'name', maxSearch: 120 }).table;
    cut.search.value = ` ${'x'.repeat(200)} `;
    expect(cut.params.value.search).toBe('x'.repeat(120));
    expect(cut.query.value.search).toBe('x'.repeat(120));
    const whole = setup({ sort: 'name' }).table;
    whole.search.value = 'x'.repeat(200);
    expect(whole.params.value.search).toBe('x'.repeat(200));
  });

  it('pages on the server; a new page size goes back to the first page', () => {
    const { table } = setup();
    table.goToPage(2);
    expect(table.params.value).toMatchObject({ limit: 50, offset: 100 });
    table.setPageSize(25);
    expect(table.params.value).toMatchObject({ limit: 25, offset: 0 });
  });

  it('searches the trimmed text from the first page; blank is no search', () => {
    const { table } = setup();
    table.goToPage(3);
    table.search.value = '  ana ';
    expect(table.search.value).toBe('  ana ');
    expect(table.params.value).toEqual({ search: 'ana', sort: 'name', limit: 50, offset: 0 });
    expect(table.filtered.value).toBe(true);
    table.search.value = '   ';
    expect(JSON.parse(JSON.stringify(table.params.value))).not.toHaveProperty('search');
    expect(table.filtered.value).toBe(false);
  });

  it('on a phone, «Load more» grows the rows from the first one, in windows of at most 100 (the server’s cap)', () => {
    const { table } = setup();
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    table.loadMore();
    expect(table.windows.value).toEqual([{ limit: 100, offset: 0 }]);
    table.loadMore();
    expect(table.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    table.loadMore();
    table.loadMore();
    expect(table.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
      { limit: 50, offset: 200 },
    ]);
    table.goToPage(0);
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
  });

  it('grows from the first row of the page it is on', () => {
    const { table } = setup();
    table.goToPage(1);
    table.loadMore();
    table.loadMore();
    expect(table.windows.value).toEqual([
      { limit: 100, offset: 50 },
      { limit: 50, offset: 150 },
    ]);
  });

  it('never asks for more than 100 rows at once, whatever the page size and the «Load more»', () => {
    const { table } = setup();
    table.setPageSize(100);
    for (let i = 0; i < 6; i++) {
      table.loadMore();
      expect(table.params.value.limit).toBeLessThanOrEqual(100);
      for (const window of table.windows.value) expect(window.limit).toBeLessThanOrEqual(100);
    }
    expect(table.windows.value.reduce((sum, w) => sum + w.limit, 0)).toBe(700);
  });

  it('the query without the window: what every window shares (search and sort)', () => {
    const { table } = setup();
    table.search.value = 'ana';
    table.goToPage(2);
    expect(table.query.value).toEqual({ search: 'ana', sort: 'name' });
    expect(table.windows.value).toEqual([{ limit: 50, offset: 100 }]);
  });

  it('restart: the page’s filters narrow the rows and start from the first page', () => {
    const { table } = setup();
    table.goToPage(1);
    table.loadMore();
    table.restart({ narrowed: true });
    expect([table.page.value, table.filtered.value]).toEqual([0, true]);
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    table.restart({ narrowed: false });
    expect(table.filtered.value).toBe(false);
  });

  it('leaves a page emptied by changes elsewhere to the DataTable it pages, so no screen has a step back to remember', () => {
    const { table } = setup();
    expect(table).not.toHaveProperty('followResult');
  });
});

// A page with filters of its own outside the table's search (Sales: the period, the status, the total) hands them over:
// they go first in the query, so with every window, a change of what they say starts again from the first page, and
// the page says whether they narrow the rows (the empty state then says «No results», not «Nothing yet»).
describe('useServerTable: in the list read’s own order', () => {
  it('without a first sort sends none until a column is picked, then that one', () => {
    const { table } = setup({});
    expect(table.params.value).toEqual({ limit: 50, offset: 0 });
    expect(table.query.value).toEqual({});
    expect(table.sort.value).toBe('');
    table.goToPage(2);
    table.setSort({ sort: 'name', dir: 'desc' });
    expect(table.params.value).toEqual({ sort: '-name', limit: 50, offset: 0 });
  });

  it('a sort taken back, as an address without one says, goes back to the read’s own order', () => {
    const { table } = setup({});
    table.setSort({ sort: 'name', dir: 'asc' });
    table.goToPage(1);
    table.setSort({ sort: '', dir: 'desc' });
    expect(table.params.value).toEqual({ limit: 50, offset: 0 });
  });

  it('sends neither the column nor its direction to a read that takes them apart, until a column is picked', () => {
    const { table } = setup({ sortForm: 'split' });
    table.search.value = 'ana';
    expect(table.query.value).toEqual({ search: 'ana' });
    table.setSort({ sort: 'name', dir: 'desc' });
    expect(table.query.value).toEqual({ search: 'ana', sort: 'name', dir: 'desc' });
  });

  it('types the sort of its query as one that may be missing', () => {
    type Sort = 'name' | '-name';
    const scope = effectScope();
    const own = scope.run(() => useServerTable<Sort>({ pageSize: 25 }))!;
    expectTypeOf(own.query.value.sort).toEqualTypeOf<Sort | undefined>();
    const sorted = scope.run(() => useServerTable<Sort>({ sort: 'name' }))!;
    expectTypeOf(sorted.query.value.sort).toEqualTypeOf<Sort>();
  });

  it('gives its DataTable no sorted column', () => {
    const scope = effectScope();
    const paging = scope.run(() => tablePaging(useServerTable({})))!;
    expect(paging.value.sort).toBeUndefined();
  });
});

describe('useServerTable: the page’s own filters', () => {
  function withFilters() {
    const filters = shallowRef<object>({ date_from: '2026-10-14' });
    const narrowed = shallowRef(false);
    const options = { sort: '-created_at', sortForm: 'split' as const, filters: () => filters.value, narrowed: () => narrowed.value };
    const { table } = setup(options);
    return { table, filters, narrowed };
  }

  it('travel in the query, before its search and sort, and so with every window', () => {
    const { table } = withFilters();
    table.search.value = '0007';
    expect(table.query.value).toEqual({ date_from: '2026-10-14', search: '0007', sort: 'created_at', dir: 'desc' });
    expect(table.params.value).toEqual({ date_from: '2026-10-14', search: '0007', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    const signed = setup({ sort: '-created_at', filters: () => ({ status: 'open' }) }).table;
    expect(signed.query.value).toEqual({ status: 'open', sort: '-created_at' });
  });

  it('a change of what they say starts again from the first page, in one window; the same filters anew are no change', async () => {
    const { table, filters } = withFilters();
    table.goToPage(2);
    filters.value = { date_from: '2026-10-14' };
    await nextTick();
    expect(table.page.value).toBe(2);
    table.loadMore();
    filters.value = { status: 'voided' };
    await nextTick();
    expect(table.page.value).toBe(0);
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    expect(table.query.value).toEqual({ status: 'voided', sort: 'created_at', dir: 'desc' });
  });

  it('the list is filtered while the page says they narrow it, or while there is a search', () => {
    const { table, narrowed } = withFilters();
    expect(table.filtered.value).toBe(false);
    narrowed.value = true;
    expect(table.filtered.value).toBe(true);
    narrowed.value = false;
    table.search.value = '0007';
    expect(table.filtered.value).toBe(true);
  });
});

describe('useServerTable: the list query «Download» and «Analyze» read', () => {
  it('is its list read with what the page sends it now, filters, search and sort, never the page', () => {
    const filters = shallowRef<object>({ status: 'open' });
    const { table } = setup({ operation: 'sale.sale.list', sort: 'number', filters: () => filters.value });
    expect(table.listQuery.value).toEqual({ operation: 'sale.sale.list', params: { status: 'open', sort: 'number' } });
    table.search.value = 'T-1';
    table.setSort({ sort: 'total', dir: 'desc' });
    table.goToPage(3);
    table.loadMore();
    filters.value = { status: 'paid' };
    expect(table.listQuery.value).toEqual({ operation: 'sale.sale.list', params: { status: 'paid', search: 'T-1', sort: '-total' } });
  });

  it('takes the sort as its read does: apart, or none while the list keeps the read’s own order', () => {
    const split = setup({ operation: 'tax.rule.list', sort: '-name', sortForm: 'split' }).table;
    expect(split.listQuery.value).toEqual({ operation: 'tax.rule.list', params: { sort: 'name', dir: 'desc' } });
    const own = setup({ operation: 'hubs.business.list' }).table;
    expect(own.listQuery.value).toEqual({ operation: 'hubs.business.list', params: {} });
  });

  it('none without its read: the table offers neither «Download» nor «Analyze»', () => {
    expect(setup({ sort: 'name' }).table.listQuery.value).toBeUndefined();
  });
});

describe('windowsOf', () => {
  it('cuts the rows from a start in windows of at most 100, what one list read takes', () => {
    expect(windowsOf(0, 50)).toEqual([{ limit: 50, offset: 0 }]);
    expect(windowsOf(0, 150)).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    expect(windowsOf(200, 100)).toEqual([{ limit: 100, offset: 200 }]);
  });

  it('cuts them in windows of `size` when it is said, for a list that grows a few rows at a time', () => {
    expect(windowsOf(40, 50, 20)).toEqual([
      { limit: 20, offset: 40 },
      { limit: 20, offset: 60 },
      { limit: 10, offset: 80 },
    ]);
  });
});

// A list whose sort is not the table's columns (the inbox, the failed events) keeps only its pages: the same windows as a
// table with a sort, grown at the end of a phone's list past the 100 rows the server gives at once.
describe('useTablePages', () => {
  it('a page alone on a desk; a phone grows it from its first row in windows of at most 100, past 100 too', () => {
    const scope = effectScope();
    const pages = scope.run(() => useTablePages())!;
    expect(pages.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    pages.loadMore();
    pages.loadMore();
    expect(pages.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    pages.goToPage(1);
    expect(pages.windows.value).toEqual([{ limit: 50, offset: 50 }]);
    pages.setPageSize(20);
    expect([pages.page.value, pages.windows.value]).toEqual([0, [{ limit: 20, offset: 0 }]]);
  });

  it('takes the page size it is given', () => {
    const scope = effectScope();
    const pages = scope.run(() => useTablePages(20))!;
    pages.goToPage(3);
    expect(pages.windows.value).toEqual([{ limit: 20, offset: 60 }]);
  });
});

describe('tablePaging: what a server-side DataTable takes from its paging state', () => {
  it('its page, page size and sort, followed as they change', () => {
    const { table } = setup({ sort: '-name', pageSize: 25 });
    const paging = tablePaging(table);
    expect(paging.value).toMatchObject({ page: 0, pageSize: 25, sort: 'name', sortDir: 'desc' });
    table.setSort({ sort: 'total', dir: 'asc' });
    table.goToPage(2);
    expect(paging.value).toMatchObject({ page: 2, sort: 'total', sortDir: 'asc' });
  });

  it('hands the table’s paging and sorting events to the state that keeps them', () => {
    const { table } = setup({ sort: 'name', pageSize: 25 });
    const paging = tablePaging(table);
    paging.value.onSortChange({ sort: 'total', dir: 'desc' });
    paging.value.onPageSizeChange(10);
    paging.value.onPageChange(3);
    paging.value.onLoadMore();
    expect([table.sort.value, table.dir.value, table.pageSize.value, table.page.value]).toEqual(['total', 'desc', 10, 3]);
    expect(table.windows.value).toEqual([{ limit: 20, offset: 30 }]);
  });
});
