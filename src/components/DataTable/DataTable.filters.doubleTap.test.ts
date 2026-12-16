// On a tablet held sideways the filters panel sits beside the list; opening or closing it widens or narrows the list
// at once, so what was under the finger is something else by the second tap of a double tap. happy-dom lays nothing
// out: each tap here is sent at the point of the screen it falls on, the second one at the point of the first, onto
// whatever the table put there once the panel moved (the next page, a row's action, «Add», the panel's «Close»).
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { byTestId, mountTable, settle, viewport } from './__tests__/harness';

const ROWS = Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1), name: `Customer ${i + 1}`, status: 'active' }));
const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', filter: { type: 'select', options: [{ value: 'active', label: 'Active' }] } },
];
const copy = { id: 'copy', label: 'Make a copy', icon: 'copy-outline' };
/** Where «Apply» (or «Close») was under the finger, on the QA's tablet held sideways. */
const SPOT = { x: 1180, y: 700 };

/** A list of customers longer than its page, with a filter, a row action and «Add». */
const mountList = () =>
  mountTable(
    { serverSide: true, rows: ROWS.slice(0, 10), total: ROWS.length, page: 0, pageSize: 10, columns: COLUMNS, actions: [copy], addable: true, testid: 'customers' },
    { attachTo: document.body },
  );

/** A finger's tap at a point of the screen, stamped with the moment the finger touched it. */
const finger = (at: { x: number; y: number }) =>
  new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1, clientX: at.x, clientY: at.y });

/** The tap `ev`, onto `el`: what the browser sends for each tap of a double tap. */
async function land(el: Element | undefined, ev: MouseEvent): Promise<void> {
  if (!el) throw new Error('nothing under the finger');
  el.dispatchEvent(ev);
  await settle();
}

const tapAt = (el: Element | undefined, at: { x: number; y: number }) => land(el, finger(at));

const one = (t: ReturnType<typeof mountTable>, id: string) => byTestId(t, id)[0];
const firstCopy = (t: ReturnType<typeof mountTable>) => t.element.querySelector('.data-table__actions ion-button') ?? undefined;

/** The panel open, from the funnel tapped long before. */
async function panelOpen(t: ReturnType<typeof mountTable>, clock: { at: number }): Promise<void> {
  await settle();
  await tapAt(one(t, 'customers-filters-toggle'), { x: 900, y: 40 });
  clock.at += 2000;
  expect(one(t, 'customers-filters-panel'), 'the panel is open').toBeDefined();
}

enableAutoUnmount(afterEach);
beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('a double tap that opens or closes the filters panel acts once', () => {
  const clock = { at: 10_000 };
  beforeEach(() => {
    clock.at = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock.at);
  });

  it('a double tap on «Apply» applies the filters and does not turn to the next page under it', async () => {
    const t = mountList();
    await panelOpen(t, clock);
    await tapAt(one(t, 'customers-filters-apply'), SPOT);
    expect(one(t, 'customers-filters-panel'), '«Apply» closed the panel').toBeUndefined();
    clock.at += 150;
    await tapAt(one(t, 'customers-page-next'), SPOT);
    expect(t.emitted('pageChange'), 'the second tap turned the page').toBeUndefined();
  });

  it('a double tap on «Apply» of a list slow to redraw, the second tap handled late, does not turn the page either', async () => {
    const t = mountList();
    await panelOpen(t, clock);
    await tapAt(one(t, 'customers-filters-apply'), SPOT);
    clock.at += 200;
    const second = finger(SPOT);
    clock.at += 600;
    await land(one(t, 'customers-page-next'), second);
    expect(t.emitted('pageChange'), 'the second tap turned the page').toBeUndefined();
  });

  it('a double tap on «Apply» does not run the row action that moved under it', async () => {
    const t = mountList();
    await panelOpen(t, clock);
    await tapAt(one(t, 'customers-filters-apply'), SPOT);
    clock.at += 150;
    await tapAt(firstCopy(t), SPOT);
    expect(t.emitted('action'), 'the second tap made a copy').toBeUndefined();
  });

  it('a double tap on «Close» of the panel does not press «Add» under it', async () => {
    const t = mountList();
    await panelOpen(t, clock);
    await tapAt(one(t, 'customers-filters-close'), { x: 1240, y: 40 });
    clock.at += 150;
    await tapAt(one(t, 'customers-add'), { x: 1240, y: 40 });
    expect(t.emitted('add'), 'the second tap pressed «Add»').toBeUndefined();
  });

  it('a double tap on the funnel opens the panel, and the second tap does not close it again', async () => {
    const t = mountList();
    await settle();
    await tapAt(one(t, 'customers-filters-toggle'), { x: 1240, y: 40 });
    clock.at += 150;
    await tapAt(one(t, 'customers-filters-close'), { x: 1240, y: 40 });
    expect(one(t, 'customers-filters-panel'), 'the second tap closed the panel').toBeDefined();
  });

  it('a tap of its own on the first filter of the panel just opened, a little away from the funnel, reaches it', async () => {
    const t = mountList();
    await settle();
    await tapAt(one(t, 'customers-filters-toggle'), { x: 1150, y: 40 });
    const filter = one(t, 'customers-filter-status');
    const reached = vi.fn();
    filter.addEventListener('click', reached);
    clock.at += 150;
    await tapAt(filter, { x: 1100, y: 110 });
    expect(reached).toHaveBeenCalledTimes(1);
  });

  it('a tap of its own, elsewhere or later, still turns the page', async () => {
    const t = mountList();
    await panelOpen(t, clock);
    await tapAt(one(t, 'customers-filters-apply'), SPOT);
    clock.at += 150;
    await tapAt(one(t, 'customers-page-next'), { x: 400, y: 700 });
    expect(t.emitted('pageChange')).toEqual([[1]]);
    clock.at += 2000;
    await tapAt(one(t, 'customers-page-next'), SPOT);
    expect(t.emitted('pageChange')).toEqual([[1], [1]]);
  });
});
