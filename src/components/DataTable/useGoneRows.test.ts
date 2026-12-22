import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, reactive } from 'vue';

import { useGoneRows } from './useGoneRows';

type Row = { id: string };
const rowsOf = (keys: string): Row[] => [...keys].map((id) => ({ id }));

/** A list that shows one row per letter of `keys`, `total` in all. */
function setup(keys: string, total = keys.length) {
  const list = reactive({ rows: rowsOf(keys), total, view: 'page 1', waiting: false });
  const gone = vi.fn();
  effectScope().run(() =>
    useGoneRows<Row>({
      rows: () => list.rows,
      total: () => list.total,
      view: () => list.view,
      waiting: () => list.waiting,
      keyOf: (row) => row.id,
      gone,
    }),
  );
  const change = async (next: Partial<{ keys: string; total: number; view: string; waiting: boolean }>): Promise<void> => {
    const { keys: shown, ...rest } = next;
    Object.assign(list, rest, shown === undefined ? {} : { rows: rowsOf(shown) });
    await nextTick();
  };
  return { gone, change };
}

describe('useGoneRows', () => {
  it('says the row that left the list', async () => {
    const { gone, change } = setup('abc');
    await change({ keys: 'ac', total: 2 });
    expect(gone.mock.calls).toEqual([[['b']]]);
  });

  it('says the last row of the list', async () => {
    const { gone, change } = setup('a');
    await change({ keys: '', total: 0 });
    expect(gone.mock.calls).toEqual([[['a']]]);
  });

  it('says nothing of a row only pushed to the next page by a new one', async () => {
    const { gone, change } = setup('abc', 9);
    await change({ keys: 'nab', total: 10 });
    expect(gone).not.toHaveBeenCalled();
  });

  it('says nothing of a row that moved to another page with as many rows as before', async () => {
    const { gone, change } = setup('abc', 9);
    await change({ keys: 'abd' });
    expect(gone).not.toHaveBeenCalled();
  });

  it('says nothing when another page or a search shows other rows', async () => {
    const { gone, change } = setup('abc', 9);
    await change({ view: 'searched', keys: 'c', total: 1 });
    expect(gone).not.toHaveBeenCalled();
  });

  it('waits for the rows of the search, asked for before they come', async () => {
    const { gone, change } = setup('abc', 9);
    await change({ view: 'searched' });
    await change({ keys: 'c', total: 1 });
    expect(gone).not.toHaveBeenCalled();
    await change({ keys: '', total: 0 });
    expect(gone.mock.calls).toEqual([[['c']]]);
  });

  it('knows the search was answered when it finds the same rows', async () => {
    const { gone, change } = setup('abc');
    await change({ view: 'searched', waiting: true });
    await change({ waiting: false });
    await change({ keys: 'ab', total: 2 });
    expect(gone.mock.calls).toEqual([[['c']]]);
  });

  it('takes no list being read, or that failed, for an empty one', async () => {
    const { gone, change } = setup('abc');
    await change({ keys: '', total: 0, waiting: true });
    await change({ keys: 'abc', total: 3, waiting: false });
    expect(gone).not.toHaveBeenCalled();
  });
});
