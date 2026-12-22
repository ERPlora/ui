// Two things a list with a zone beside it needs: the row the page shows beside the list is marked (`current`), and a
// datum the table already shows inside another column still goes in the download (`exportOnly`), never painted.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { SHELL_CONFIG_KEY } from '../../shell/shell-config';
import { clearLayout, layOutBox } from '../../testing/dataTable';
import { clearPage, click, mountTable, settle } from './__tests__/harness';
import type { DataTableColumn } from './types';

afterEach(() => {
  clearLayout();
  clearPage();
});

type Row = Record<string, unknown>;
const ROWS = [
  { id: '1', contact: 'Lucía Ferrer', subject: 'Cena de empresa', status: 'open' },
  { id: '2', contact: 'Andrea Soler', subject: 'Mesa para 12', status: 'open' },
];
const COLUMNS: DataTableColumn<Row>[] = [
  { key: 'contact', label: 'Contact' },
  { key: 'subject', label: 'Subject', exportOnly: true },
  { key: 'status', label: 'Status' },
];
const QUERY = { operation: 'email_inbox.conversation.list', params: {} };
const hook = (id: string): HTMLElement | null => document.querySelector(`[data-testid="mail-${id}"]`);
const rowOf = (id: string): HTMLElement | null => document.querySelector(`[data-testid="mail-row"][data-id="${id}"]`);

function mountList(props: Record<string, unknown> = {}, exportList = vi.fn().mockResolvedValue(undefined)) {
  return mountTable(
    { rows: ROWS, columns: COLUMNS, title: 'Conversations', table: { listQuery: shallowRef(QUERY) }, testid: 'mail', ...props },
    { provide: { [SHELL_CONFIG_KEY]: { homePath: '/', chrome: { exportList } } }, attachTo: document.body },
  );
}

describe('the row the page shows beside the list (`current`)', () => {
  it('is marked, and only that one', async () => {
    layOutBox(900);
    mountList({ current: '2' });
    await settle();
    expect(rowOf('2')?.classList.contains('data-table__row--current')).toBe(true);
    expect(rowOf('2')?.getAttribute('aria-current')).toBe('true');
    expect(rowOf('1')?.classList.contains('data-table__row--current')).toBe(false);
    expect(rowOf('1')?.hasAttribute('aria-current')).toBe(false);
  });

  it('marks none without it', async () => {
    layOutBox(900);
    mountList();
    await settle();
    expect(document.querySelectorAll('.data-table__row--current')).toHaveLength(0);
  });
});

describe('a column only for the download (`exportOnly`)', () => {
  it('is never painted: not in the table, not under the row, not among the columns to choose', async () => {
    layOutBox(320);
    mountList({ columnPicker: true });
    await settle();
    const headers = [...document.querySelectorAll('thead th')].map((cell) => cell.textContent?.trim());
    expect(headers.some((text) => text?.includes('Subject'))).toBe(false);
    expect(document.body.textContent).not.toContain('Cena de empresa');
    expect(document.querySelector('.data-table__expand')).toBeNull();
  });

  it('goes in the download with the others, in its place', async () => {
    layOutBox(900);
    const exportList = vi.fn().mockResolvedValue(undefined);
    mountList({}, exportList);
    await settle();
    await click(hook('download'));
    await click(hook('download-csv'));
    expect(exportList.mock.calls[0][0].columns).toEqual([
      { key: 'contact', label: 'Contact' },
      { key: 'subject', label: 'Subject' },
      { key: 'status', label: 'Status' },
    ]);
  });
});
