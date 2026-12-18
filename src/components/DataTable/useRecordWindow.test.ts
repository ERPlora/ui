// A record a list opens in a window over itself, by its id: the table keeps that id in the address (`v-model:record`), so
// a reload or a link opens the window again, read from the server when the list does not show it. Closing the window
// with its own button, or saving, takes it out of the address; Back takes it out and the window closes. Who may not open
// a record from its row gets no window from a link either, and is told so; a list that only shows its records now (the
// deleted ones, a deactivated list) opens none from a link, as from a row, without a word. «New» is the same window,
// empty and without an address.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { toastError } from '../../shell/toast';
import { useRecordWindow } from './useRecordWindow';

vi.mock('../../shell/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shell/toast')>()),
  toastError: vi.fn(() => 'toast-id'),
}));

interface Row {
  id: string;
  name: string;
}

const ROWS: Row[] = [
  { id: 'r1', name: 'Hair' },
  { id: 'r2', name: 'Colour' },
];
const NAILS: Row = { id: 'r9', name: 'Nails' };

const settle = async () => {
  for (let i = 0; i < 4; i += 1) await nextTick();
};

function setup(over: { read?: (id: string) => Promise<Row>; allowed?: () => boolean; readOnly?: () => boolean } = {}) {
  const read = vi.fn(over.read ?? (async () => NAILS));
  const win = useRecordWindow<Row>({
    rows: () => ROWS,
    read,
    readError: () => 'Could not load it.',
    allowed: over.allowed,
    readOnly: over.readOnly,
  });
  const state = () => ({ record: win.record.value, open: win.open.value, shown: win.shown.value });
  return { win, read, state };
}

afterEach(() => {
  vi.mocked(toastError).mockClear();
  document.documentElement.lang = '';
});

describe('useRecordWindow', () => {
  it('a tap on a row opens the window on it and puts its id in the address, without asking the server', async () => {
    const { win, read, state } = setup();
    win.show(ROWS[1]);
    await settle();
    expect(state()).toEqual({ record: 'r2', open: true, shown: ROWS[1] });
    expect(read).not.toHaveBeenCalled();
  });

  it('an address naming a record the list does not show reads it and opens the window on it', async () => {
    const { win, read, state } = setup();
    win.record.value = 'r9';
    await settle();
    expect(read).toHaveBeenCalledWith('r9');
    expect(state()).toEqual({ record: 'r9', open: true, shown: NAILS });
  });

  it('closing the window with its own button takes the record out of the address and keeps what it showed', async () => {
    const { win, state } = setup();
    win.show(ROWS[0]);
    await settle();
    win.open.value = false;
    await settle();
    expect(state()).toEqual({ record: null, open: false, shown: ROWS[0] });
  });

  it('Back (the table drops the record from the address) closes the window', async () => {
    const { win, state } = setup();
    win.show(ROWS[0]);
    await settle();
    win.record.value = null;
    await settle();
    expect(state().open).toBe(false);
  });

  it('Back pressed while the record of a link is still being read leaves the window closed when it arrives', async () => {
    let reply: (row: Row) => void = () => undefined;
    const { win, state } = setup({ read: () => new Promise<Row>((resolve) => (reply = resolve)) });
    win.record.value = 'r9';
    await settle();
    win.record.value = null;
    await settle();
    reply(NAILS);
    await settle();
    expect(state()).toEqual({ record: null, open: false, shown: null });
  });

  it('a record that can no longer be read says why in a toast and leaves the list as it was', async () => {
    const { win, state } = setup({ read: () => Promise.reject(new Error('That category does not exist in this business.')) });
    win.record.value = 'r9';
    await settle();
    expect(toastError).toHaveBeenCalledWith('That category does not exist in this business.');
    expect(state()).toEqual({ record: null, open: false, shown: null });
  });

  it('a read that fails without words of its own says the list’s', async () => {
    const { win } = setup({ read: () => Promise.reject('offline') });
    win.record.value = 'r9';
    await settle();
    expect(toastError).toHaveBeenCalledWith('Could not load it.');
  });

  it('who may not open a record gets no window from a link, nothing is read, and a toast says so once', async () => {
    const { win, read, state } = setup({ allowed: () => false });
    win.record.value = 'r1';
    await settle();
    expect(state()).toEqual({ record: null, open: false, shown: null });
    expect(read).not.toHaveBeenCalled();
    expect(vi.mocked(toastError).mock.calls).toEqual([['You do not have permission to open this.']]);
  });

  it('the refusal is said in the language of the page', async () => {
    document.documentElement.lang = 'es';
    const { win } = setup({ allowed: () => false });
    win.record.value = 'r1';
    await settle();
    expect(vi.mocked(toastError).mock.calls).toEqual([['No tienes permiso para abrir esto.']]);
  });

  it('a list that only shows its records now opens none from a link, reads nothing and says nothing', async () => {
    const { win, read, state } = setup({ readOnly: () => true });
    win.record.value = 'r9';
    await settle();
    expect(state()).toEqual({ record: null, open: false, shown: null });
    expect(read).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('who may not open a record is told so on a list that only shows its records now too', async () => {
    const { win } = setup({ allowed: () => false, readOnly: () => true });
    win.record.value = 'r2';
    await settle();
    expect(toastError).toHaveBeenCalledExactlyOnceWith('You do not have permission to open this.');
  });

  it('who may open records is told nothing when the window opens or closes', async () => {
    const { win } = setup();
    win.record.value = 'r1';
    await settle();
    win.open.value = false;
    await settle();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('«New» opens the same window empty and without an address; another record shown before is not its content', async () => {
    const { win, state } = setup();
    win.show(ROWS[0]);
    await settle();
    win.open.value = false;
    await settle();
    win.create();
    await settle();
    expect(state()).toEqual({ record: null, open: true, shown: null });
  });
});
