// A phone's rows grow at the end of their scroll instead of paging; a desk keeps its numbered pager.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { crossBreakpoint, dataRows, mountTable, settle, text, type, viewport } from './__tests__/harness';

beforeEach(() => {
  viewport(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

type Table = ReturnType<typeof mountTable>;
const NAME = [{ key: 'name', label: 'Name' }];
const rowsOf = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => ({ id: String(offset + i + 1), name: `Servicio ${offset + i + 1}` }));
const info = (t: Table) => text(t.element.querySelector('.data-table__pager-info'));
const infinite = (t: Table) => t.element.querySelector('ion-infinite-scroll') as (HTMLElement & { disabled?: boolean }) | null;
const pageButtons = (t: Table) => t.element.querySelectorAll('.data-table__pager-nav .data-table__page');
async function scrollToEnd(t: Table): Promise<void> {
  infinite(t)?.dispatchEvent(new CustomEvent('ionInfinite', { bubbles: true }));
  await settle();
}
const phoneList = (extra: Record<string, unknown> = {}) => mountTable({ rows: rowsOf(25), columns: NAME, ...extra });

/** The page around a phone's list: 800 px tall, scrolled where `content()` px of rows leave it. */
function page(content: () => number): HTMLElement {
  const el = document.createElement('div');
  el.className = 'ion-content-scroll-host';
  Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 800 });
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: content });
  document.body.append(el);
  return el;
}
/** Lets the table patch and its infinite scroll measure the page on the next frame. */
async function nextFrame(): Promise<void> {
  await settle();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await settle();
}

describe('a phone’s rows load the next ones at the end of the scroll', () => {
  it('client: one page of rows, then one more at each end, without a numbered pager', async () => {
    const t = phoneList();
    await settle();
    expect(dataRows(t)).toHaveLength(10);
    expect(pageButtons(t)).toHaveLength(0);
    await scrollToEnd(t);
    expect(dataRows(t)).toHaveLength(20);
    expect(info(t)).toBe('Showing 1–20 of 25 records');
    await scrollToEnd(t);
    expect(dataRows(t)).toHaveLength(25);
    expect(infinite(t)?.disabled).toBe(true);
    expect(info(t)).toBe('25 records');
  });

  it('client: grown rows start again from one page when the filters change', async () => {
    const t = phoneList({ columns: [{ key: 'name', label: 'Name', filter: { type: 'text' } }] });
    await settle();
    await scrollToEnd(t);
    expect(dataRows(t)).toHaveLength(20);
    await t.setProps({ filters: { name: 'Servicio' } });
    await settle();
    expect(dataRows(t)).toHaveLength(10);
    expect(info(t)).toBe('Showing 1–10 of 25 records');
  });

  it('the indicator sits right after the table, and the page scrolls the rows: the table is no scroll host of its own', async () => {
    const t = phoneList({ fill: true });
    await settle();
    const scroll = t.element.querySelector('.data-table__scroll');
    expect(infinite(t)?.previousElementSibling).toBe(scroll);
    expect(scroll?.classList.contains('ion-content-scroll-host')).toBe(false);
  });

  it('a desk keeps its numbered pager and no infinite scroll', async () => {
    viewport(false);
    const t = phoneList();
    await settle();
    expect(infinite(t)).toBeNull();
    expect(pageButtons(t).length).toBeGreaterThan(1);
  });

  it('server: asks the parent to grow the window (loadMore), never another page', async () => {
    const t = phoneList({ serverSide: true, rows: rowsOf(10), total: 120, page: 0 });
    await settle();
    await scrollToEnd(t);
    expect(t.emitted('loadMore')).toEqual([[]]);
    expect(t.emitted('pageChange')).toBeUndefined();
  });

  // The search box waits 250 ms before it searches: a person who reaches the end meanwhile asks for more of the rows
  // before, an ask the new search drops. The new rows, at the end of the page with nothing left to scroll, ask again.
  it('server: rows of a new search left at the end of the page grow, though the end asked for more of the rows before', async () => {
    let content = 2000;
    const t = mountTable({ serverSide: true, searchable: true, rows: rowsOf(10), total: 120, page: 0, pageSize: 10, columns: NAME }, { attachTo: page(() => content) });
    await settle();
    await scrollToEnd(t);
    expect(t.emitted('loadMore')).toHaveLength(1);
    await t.setProps({ rows: rowsOf(20) });
    await nextFrame();
    content = 800;
    await type(t, 'Servicio 9');
    await t.setProps({ search: 'Servicio 9', rows: rowsOf(10, 90), total: 11 });
    await nextFrame();
    expect(t.emitted('loadMore')).toHaveLength(2);
  });

  it('server: the same, when the new search lands before the rows the end asked for', async () => {
    let content = 2000;
    const t = mountTable({ serverSide: true, searchable: true, rows: rowsOf(10), total: 120, page: 0, pageSize: 10, columns: NAME }, { attachTo: page(() => content) });
    await settle();
    await scrollToEnd(t);
    content = 800;
    await type(t, 'Servicio 9');
    await t.setProps({ search: 'Servicio 9', rows: rowsOf(10, 90), total: 11 });
    await nextFrame();
    expect(t.emitted('loadMore')).toHaveLength(2);
  });

  it('server: an end reached while a new search loads, answered with as many rows as were on screen, still grows', async () => {
    let content = 2000;
    const t = mountTable({ serverSide: true, searchable: true, rows: rowsOf(10), total: 120, page: 0, pageSize: 10, columns: NAME }, { attachTo: page(() => content) });
    await settle();
    await scrollToEnd(t);
    await t.setProps({ rows: rowsOf(20) });
    await nextFrame();
    await type(t, 'Servicio 9');
    await t.setProps({ search: 'Servicio 9', loading: true });
    await scrollToEnd(t);
    expect(t.emitted('loadMore')).toHaveLength(2);
    content = 800;
    await t.setProps({ loading: false, rows: rowsOf(20, 90), total: 30 });
    await nextFrame();
    expect(t.emitted('loadMore')).toHaveLength(3);
  });

  it.each([
    ['other filters', { filters: { name: 'Servicio 9' } }],
    ['another sort', { sort: 'name', sortDir: 'desc' }],
    ['another page size', { pageSize: 10 }],
  ])('server: %s left at the end of the page grow too', async (_, restart) => {
    let content = 2000;
    const columns = [{ key: 'name', label: 'Name', sortable: true, filter: { type: 'text' } }];
    const t = mountTable({ serverSide: true, rows: rowsOf(20), total: 120, page: 0, pageSize: 20, columns }, { attachTo: page(() => content) });
    await settle();
    await scrollToEnd(t);
    content = 800;
    await t.setProps({ ...restart, rows: rowsOf(10, 90), total: 11 });
    await nextFrame();
    expect(t.emitted('loadMore')).toHaveLength(2);
  });

  it('client: rows of a new search left at the end of the page grow, though the end grew the rows before', async () => {
    let content = 2000;
    const t = mountTable({ rows: rowsOf(60), columns: NAME, searchable: true, searchKeys: ['name'] }, { attachTo: page(() => content) });
    await settle();
    await scrollToEnd(t);
    expect(dataRows(t)).toHaveLength(20);
    content = 800;
    await type(t, 'Servicio 1');
    await nextFrame();
    expect(dataRows(t)).toHaveLength(11);
  });

  it('server: a later page of a desk taken to a phone, or a grown window taken back to a desk, starts from the first page', async () => {
    viewport(false);
    const t = mountTable({ serverSide: true, rows: rowsOf(10, 20), total: 120, page: 2, columns: NAME });
    await settle();
    crossBreakpoint(true);
    await settle();
    expect(t.emitted('pageChange')).toEqual([[0]]);
    await t.setProps({ page: 0, rows: rowsOf(20) });
    await settle();
    crossBreakpoint(false);
    await settle();
    expect(t.emitted('pageChange')).toEqual([[0], [0]]);
  });
});
