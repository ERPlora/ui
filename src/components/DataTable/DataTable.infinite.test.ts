// A phone's rows grow at the end of their scroll instead of paging; a desk keeps its numbered pager.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { crossBreakpoint, dataRows, mountTable, settle, text, viewport } from './__tests__/harness';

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
