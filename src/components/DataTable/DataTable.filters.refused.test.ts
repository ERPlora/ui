import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dateFieldProps } from '../DateTimeField/__tests__/pickers';
import { control, pick, typeIn } from './__tests__/filter-table';
import { byTestId, click, mountTable, settle, viewport } from './__tests__/harness';
import type { DataTableFilters } from './types';

beforeEach(() => {
  viewport(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

type Page = ReturnType<typeof mountTable>;
type Read = (filters: DataTableFilters) => Record<string, string>;

const COLUMNS = [
  { key: 'issued', label: 'Issued', filter: { type: 'daterange' } },
  { key: 'total', label: 'Total', filter: { type: 'range', amount: true, keys: ['total_min', 'total_max'] } },
  { key: 'guests', label: 'Guests', filter: { type: 'range', step: 1 } },
];
const ROWS = [{ id: '1', issued: '2026-10-01', total: 12.5, guests: 2 }];

const NOT_AN_AMOUNT = 'Not an amount.';
const NOT_WHOLE = 'Not a whole number.';
const REVERSED = 'Ends before it starts.';
/** What a page of the Hub cannot read in the filters applied, as it reads them: on every change of them. */
const readAsAPage: Read = (filters) => ({
  ...(filters.total_max && !/^\d+(,\d+)?$/.test(filters.total_max) ? { total_max: NOT_AN_AMOUNT } : {}),
  ...(filters.guests_to && !/^\d+$/.test(filters.guests_to) ? { guests_to: NOT_WHOLE } : {}),
  ...(filters.issued_from && filters.issued_to && filters.issued_from > filters.issued_to ? { issued_to: REVERSED } : {}),
});

/** A list page: its filters in `v-model:filters`, and what it cannot read of them in `filterErrors`. */
function mountPage(read: Read, filters: DataTableFilters = {}): Page {
  const page: Page = mountTable(
    {
      rows: ROWS,
      columns: COLUMNS,
      testid: 'rules',
      pageSizeOptions: [],
      filters,
      filterErrors: read(filters),
      'onUpdate:filters': (next: DataTableFilters) => void page.setProps({ filters: next, filterErrors: read(next) }),
    },
    { attachTo: document.body },
  );
  return page;
}

const funnel = (t: Page) => byTestId(t, 'rules-filters-toggle')[0] as HTMLElement & { color?: string };
const panelOpen = (t: Page) => byTestId(t, 'rules-filters-panel').length > 0;
const refused = (t: Page) => [funnel(t).color ?? null, funnel(t).getAttribute('data-invalid')];
const RED = ['danger', 'true'];
const NORMAL = [null, null];
/** The message under a filter's control: an ion-input's `errorText`, a day field's `error-text`. */
function messageOf(t: Page, name: string): string | undefined {
  const day = dateFieldProps(t, `rules-filter-${name}`);
  if (day) return (day.errorText as string | undefined) || undefined;
  return (control(t, name) as HTMLElement & { errorText?: string }).errorText || undefined;
}
async function open(t: Page): Promise<void> {
  if (!panelOpen(t)) await click(funnel(t));
}
async function apply(t: Page): Promise<void> {
  await click(byTestId(t, 'rules-filters-apply')[0]);
}
async function close(t: Page): Promise<void> {
  await click(byTestId(t, 'rules-filters-close')[0]);
}

/** Each kind of filter a page may refuse, and how a person sets one of its ends in the panel. */
const KINDS: Array<[string, string, string, string, (t: Page, value: string) => Promise<void>, DataTableFilters]> = [
  ['an amount it cannot read', 'total_max', 'xyz', NOT_AN_AMOUNT, (t, v) => typeIn(control(t, 'total_max'), v), {}],
  ['a number that is no whole number', 'guests_to', '2.5', NOT_WHOLE, (t, v) => typeIn(control(t, 'guests_to'), v), {}],
  ['a date range that ends before it starts', 'issued_to', '2026-10-10', REVERSED, (t, v) => pick(t, 'issued_to', v), { issued_from: '2026-10-20' }],
];

describe('a filter the page cannot read, as the message of a form field', () => {
  it.each(KINDS)('%s: gone while it is corrected, back with the red funnel at each «Apply» of the same value', async (_, name, bad, message, set, before) => {
    const t = mountPage(readAsAPage, before);
    await settle();
    await open(t);
    await set(t, bad);
    await apply(t);
    expect(refused(t), 'the first «Apply»').toEqual(RED);
    await open(t);
    expect(messageOf(t, name)).toBe(message);

    await set(t, name === 'issued_to' ? '2026-10-11' : bad.slice(0, -1));
    expect(messageOf(t, name), 'gone while it is corrected').toBeUndefined();
    await set(t, bad);
    await apply(t);
    expect(refused(t), 'the same value applied again').toEqual(RED);
    await open(t);
    expect(messageOf(t, name), 'the panel opened again').toBe(message);
  });

  it.each(KINDS)('%s: closing the panel without applying keeps the value applied and its message', async (_, name, bad, message, set, before) => {
    const t = mountPage(readAsAPage, { ...before, [name]: bad });
    await settle();
    await open(t);
    await set(t, name === 'issued_to' ? '2026-10-11' : bad.slice(0, -1));
    await close(t);
    expect(refused(t)).toEqual(RED);
    await open(t);
    expect(messageOf(t, name)).toBe(message);
  });

  it('a value corrected and applied is no longer judged by the message of the one it replaced, while the server answers', async () => {
    // The server's answer (a 422) arrives later: until then the page still hands over the message of «xyz».
    const serverSaid = { total_max: NOT_AN_AMOUNT };
    const t = mountPage(() => serverSaid, { total_max: 'xyz' });
    await settle();
    expect(refused(t)).toEqual(RED);
    await open(t);
    await typeIn(control(t, 'total_max'), '12');
    await apply(t);
    expect(refused(t), 'nothing said yet about «12»').toEqual(NORMAL);
    await t.setProps({ filterErrors: { total_max: 'Too large.' } });
    await settle();
    expect(refused(t), 'the server’s answer about «12»').toEqual(RED);
    await open(t);
    expect(messageOf(t, 'total_max')).toBe('Too large.');
  });
});
