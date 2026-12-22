// A ticked row that leaves the list (deleted here or on another device) leaves the selection with it.
import { afterEach, describe, expect, it } from 'vitest';

import { clearPage, mountTable, NAME, PEOPLE, settle, type Table } from './__tests__/harness';

afterEach(clearPage);

const count = (t: Table): string | undefined => t.element.querySelector('.data-table__selection-bar strong')?.textContent?.trim();
const ticked = (t: Table): unknown => (t.props() as Record<string, unknown>).selected;
const SERVER = { serverSide: true, selectable: true, columns: NAME, rows: PEOPLE, total: 12, page: 0, pageSize: 2 };

describe('a ticked row that leaves the list', () => {
  it('leaves the selection, and the page is told', async () => {
    const t = mountTable({ ...SERVER, total: 2, selected: ['1', '2'], 'onUpdate:selected': (selected: string[]) => t.setProps({ selected }) });
    await settle();
    expect(count(t)).toBe('2 selected');
    await t.setProps({ rows: [PEOPLE[1]], total: 1 });
    await settle();
    expect(ticked(t)).toEqual(['2']);
    expect(count(t)).toBe('1 selected');
  });

  it('leaves the selection of a full page too, where the next row of the list takes its place', async () => {
    const t = mountTable({ ...SERVER, selected: ['1', '2'], 'onUpdate:selected': (selected: string[]) => t.setProps({ selected }) });
    await settle();
    await t.setProps({ rows: [PEOPLE[1], { id: '3', name: 'Eva' }], total: 11 });
    await settle();
    expect(ticked(t)).toEqual(['2']);
  });

  it('takes the bar away when it was the only one, also in a table that holds every row', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, selectable: true, selected: ['1'], 'onUpdate:selected': (selected: string[]) => t.setProps({ selected }) });
    await settle();
    await t.setProps({ rows: [PEOPLE[1]] });
    await settle();
    expect(ticked(t)).toEqual([]);
    expect(count(t)).toBeUndefined();
  });

  it.each([
    { change: 'another page', props: { page: 1, rows: [{ id: '3', name: 'Eva' }], total: 3 } },
    { change: 'a search', props: { search: 'eva', rows: [{ id: '3', name: 'Eva' }], total: 1 } },
    { change: 'a filter of the page', props: { table: { listQuery: { value: { operation: 'x.y.list', params: { state: 'on' } } } }, rows: [], total: 0 } },
  ])('stays ticked when $change shows other rows', async ({ props }) => {
    const t = mountTable({ ...SERVER, selected: ['1'] });
    await settle();
    await t.setProps(props);
    await settle();
    expect(t.emitted('update:selected')).toBeUndefined();
    expect(count(t)).toBe('1 selected');
  });

  it('stays ticked while the list is read again or could not be read', async () => {
    const t = mountTable({ rows: PEOPLE, columns: NAME, selectable: true, selected: ['1'] });
    await settle();
    await t.setProps({ rows: [], loading: true });
    await t.setProps({ loading: false, error: 'No connection' });
    await t.setProps({ rows: PEOPLE, error: undefined });
    await settle();
    expect(t.emitted('update:selected')).toBeUndefined();
  });
});
