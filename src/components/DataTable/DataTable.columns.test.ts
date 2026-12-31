// One table in every size: the columns that do not fit the table's own box leave one at a time and wait under their
// row, «+N» counts them and opens the column chooser, and the person's choice wins over the automatic fit.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { clearLayout, layOutBox, resize } from '../../testing/dataTable';
import { byTestId, childRows, clearPage, click, dataRows, headers, ionChange, mountTable, settle, text, viewport } from './__tests__/harness';

// The first column keeps 8rem (128px), every other one 5rem (80px), and the row actions one icon and the 8px of padding
// before it (52px).
const ACTIONS_PX = 44 + 8;
const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'sku', label: 'SKU', minWidth: '5rem', priority: 1 },
  { key: 'price', label: 'Price', minWidth: '5rem', priority: 2 },
  { key: 'notes', label: 'Notes', minWidth: '5rem', priority: 3 },
];
const ROWS = [
  { id: '1', name: 'Ana', sku: 'A-1', price: '5,00 €', notes: 'Fragile' },
  { id: '2', name: 'Luis', sku: 'L-2', price: '9,00 €', notes: 'Heavy' },
];
const ACTIONS = [{ id: 'edit', label: 'Edit', icon: 'create-outline' }];
const ALL = 128 + 3 * 80 + ACTIONS_PX;
const ARROW = 44;
const table = { rows: ROWS, columns: COLUMNS, actions: ACTIONS, testid: 'items', pageSizeOptions: [] };

type Mounted = ReturnType<typeof mountTable>;
/** The headers of the data columns in the table (not the arrow's nor the actions'). */
const shown = (t: Mounted) => headers(t).filter((label) => !/^\+\d+$/.test(label) && label !== 'Actions');
const more = (t: Mounted) => byTestId(t, 'items-more-columns')[0] as HTMLElement | undefined;
const arrows = (t: Mounted) => [...t.element.querySelectorAll('tbody .data-table__expand')] as HTMLElement[];
const detailLabels = (t: Mounted) => childRows(t).map((row) => [...row.querySelectorAll('dt')].map((dt) => text(dt)));
const column = (t: Mounted, key: string) => byTestId(t, `items-column-${key}`)[0];

async function mounted(props: Record<string, unknown> = {}, width = ALL): Promise<Mounted> {
  layOutBox(width);
  const t = mountTable({ ...table, ...props }, { attachTo: document.body });
  await settle();
  await settle();
  return t;
}

beforeEach(() => {
  viewport(false);
});
afterEach(() => {
  clearLayout();
  clearPage();
});

describe('the columns that fit the table’s own box', () => {
  it('a box wide enough keeps every column: no arrow and no «+N»', async () => {
    const t = await mounted();
    expect(headers(t)).toEqual(['Name', 'SKU', 'Price', 'Notes', 'Actions']);
    expect([arrows(t), more(t)]).toEqual([[], undefined]);
  });

  it('a narrower box gives up the highest priority number first, one at a time, and takes them back as it widens', async () => {
    const t = await mounted();
    await resize(ALL - 1);
    expect(shown(t)).toEqual(['Name', 'SKU', 'Price']);
    expect(text(more(t))).toBe('+1');
    await resize(128 + 80 + ACTIONS_PX + ARROW);
    expect(shown(t)).toEqual(['Name', 'SKU']);
    expect(text(more(t))).toBe('+2');
    await resize(200);
    expect(shown(t)).toEqual(['Name']);
    await resize(ALL);
    expect(headers(t)).toEqual(['Name', 'SKU', 'Price', 'Notes', 'Actions']);
  });

  it('between equal priorities the rightmost leaves first; no priority counts as 10', async () => {
    const plain = COLUMNS.map((each) => ({ ...each, priority: undefined }));
    const t = await mounted({ columns: [...plain.slice(0, 2), { ...plain[2], priority: 11 }, plain[3]] }, ALL - 1);
    expect(shown(t)).toEqual(['Name', 'SKU', 'Notes']);
    await resize(128 + 80 + ACTIONS_PX + ARROW);
    expect(shown(t)).toEqual(['Name', 'SKU']);
  });

  it('the first column and the row actions never leave, named by the row’s first column', async () => {
    const t = await mounted({}, 100);
    expect(headers(t)).toEqual(['Name', '+3', 'Actions']);
    expect(byTestId(t, 'items-row-1-edit')[0].getAttribute('title')).toBe('Edit: Ana');
  });

  it('a column marked `hidden` starts under the row, however wide the box', async () => {
    const t = await mounted({ columns: [...COLUMNS.slice(0, 3), { ...COLUMNS[3], hidden: true }] });
    expect(shown(t)).toEqual(['Name', 'SKU', 'Price']);
    expect(text(more(t))).toBe('+1');
  });
});

describe('the row opens under itself', () => {
  it('its arrow shows only what is under the rows, one row at a time, and tells `update:expanded`', async () => {
    const t = await mounted({ rowClickable: true }, ALL - 1);
    expect(arrows(t)).toHaveLength(2);
    await click(arrows(t)[0]);
    expect(dataRows(t).map((row) => row.nextElementSibling?.classList.contains('data-table__child') === true)).toEqual([true, false]);
    expect(detailLabels(t)).toEqual([['Notes']]);
    expect(text(childRows(t)[0].querySelector('dd'))).toBe('Fragile');
    await click(arrows(t)[1]);
    expect(childRows(t).map((row) => row.getAttribute('data-id'))).toEqual(['2']);
    expect(t.emitted('update:expanded')).toEqual([['1'], ['2']]);
    expect(t.emitted('rowClick')).toBeUndefined();
  });

  it('its arrow is named with its row, and a first column holding a list never names it «[object Object]»', async () => {
    const named = (t: Mounted) => arrows(t).map((arrow) => arrow.getAttribute('aria-label'));
    expect(named(await mounted({}, ALL - 1))).toEqual(['Show hidden fields: Ana', 'Show hidden fields: Luis']);
    clearPage();
    const listed = ROWS.map((row) => ({ ...row, name: [{ name: row.name, address: 'shop@example.com' }] }));
    expect(named(await mounted({ rows: listed }, ALL - 1))).toEqual(['Show hidden fields', 'Show hidden fields']);
  });

  it('`v-model:expanded`: the parent opens a row, and closes it', async () => {
    const t = await mounted({ expanded: '2' }, ALL - 1);
    expect(childRows(t).map((row) => row.getAttribute('data-id'))).toEqual(['2']);
    await t.setProps({ expanded: null });
    await settle();
    expect(childRows(t)).toHaveLength(0);
  });

  it('a column’s own slot paints it in the table and under the row, told which', async () => {
    const columns = COLUMNS.map((each) => ({ ...each, cell: 'cell' }));
    const slots = { cell: '<template #cell="{ value, detail }"><b class="own">{{ value }}{{ detail ? " (open)" : "" }}</b></template>' };
    layOutBox(ALL - 1);
    const t = mountTable({ ...table, columns, expanded: '1' }, { attachTo: document.body, slots });
    await settle();
    await settle();
    expect(text(childRows(t)[0].querySelector('.own'))).toBe('Fragile (open)');
    expect(text(dataRows(t)[0].querySelector('td .own'))).toBe('A-1');
  });
});

describe('the column chooser', () => {
  it('opens from the toolbar and from «+N», on a phone too', async () => {
    const t = await mounted({}, ALL - 1);
    await click(more(t));
    expect(byTestId(t, 'items-columns-modal')[0].querySelector('.data-table__columns')).not.toBeNull();
    await click(byTestId(t, 'items-columns-close')[0]);
    viewport(true);
    const phone = mountTable(table);
    await settle();
    expect(byTestId(phone, 'items-columns')).toHaveLength(1);
  });

  it('a column put in the table pushes the next one under the row; «Automatic» gives the fit back', async () => {
    const t = await mounted({}, ALL - 1);
    await click(byTestId(t, 'items-columns')[0]);
    await ionChange(column(t, 'notes'), { checked: true });
    expect(t.emitted('update:columnChoice')).toEqual([[{ notes: 'table' }]]);
    expect(shown(t)).toEqual(['Name', 'SKU', 'Notes']);
    await click(byTestId(t, 'items-columns-automatic')[0]);
    expect(t.emitted('update:columnChoice')?.at(-1)).toEqual([{}]);
    expect(shown(t)).toEqual(['Name', 'SKU', 'Price']);
  });

  it('a column put in the table that does not fit even alone takes no other with it, and the chooser says so', async () => {
    // «Notes» asks 15rem (240px); beside the name, the arrow and the actions there is room for one 5rem column.
    const columns = COLUMNS.map((each) => (each.key === 'notes' ? { ...each, minWidth: '15rem' } : each));
    const t = await mounted({ columns }, 128 + 80 + ACTIONS_PX + ARROW);
    expect(shown(t)).toEqual(['Name', 'SKU']);
    await click(byTestId(t, 'items-columns')[0]);
    await ionChange(column(t, 'notes'), { checked: true });
    expect(shown(t)).toEqual(['Name', 'SKU']);
    const notes = column(t, 'notes') as HTMLElement & { checked: boolean };
    expect([notes.checked, text(notes.closest('ion-item')?.querySelector('ion-note') ?? null)]).toEqual([
      true,
      'Does not fit on this screen: shows when the row opens',
    ]);
  });

  it('a column put under the row stays there however wide the box', async () => {
    const t = await mounted();
    await click(byTestId(t, 'items-columns')[0]);
    await ionChange(column(t, 'sku'), { checked: false });
    expect(shown(t)).toEqual(['Name', 'Price', 'Notes']);
    expect(arrows(t)).toHaveLength(2);
  });

  it('`v-model:columnChoice`: the parent’s choice places the columns', async () => {
    const t = await mounted({ columnChoice: { price: 'row' } });
    expect(shown(t)).toEqual(['Name', 'SKU', 'Notes']);
    await t.setProps({ columnChoice: {} });
    await settle();
    expect(shown(t)).toEqual(['Name', 'SKU', 'Price', 'Notes']);
  });

  it('a table of one column, or with the chooser turned off, has no chooser', async () => {
    const one = await mounted({ columns: [COLUMNS[0]] });
    expect(byTestId(one, 'items-columns')).toHaveLength(0);
    const off = await mounted({ columnPicker: false }, ALL - 1);
    expect(byTestId(off, 'items-columns')).toHaveLength(0);
    expect(byTestId(off, 'items-columns-modal')).toHaveLength(0);
    expect(more(off)).toBeUndefined();
  });
});
