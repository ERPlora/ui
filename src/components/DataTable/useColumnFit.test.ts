import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import type { DataTableColumn } from './types';
import { EXPAND_CELL_PX } from './useColumnFit';
import { mockResizeObserver } from '../../testing/dataTable';
import { ALL, box, COLUMNS, fitOf, Host, mounted, resize } from './__tests__/column-fit-host';


describe('useColumnFit: which columns fit the box the rows have', () => {
  beforeEach(() => {
    box.width = 0;
    box.observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.documentElement.style.fontSize = '';
  });

  it('a box not laid out yet (0 px wide) hides nothing on its own', async () => {
    const wrapper = await mounted();
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku', 'price', 'notes'], hidden: [] });
  });

  it('still puts under the row what the person or a `hidden` column placed there', async () => {
    const wrapper = await mounted({ placements: { price: 'row' } });
    expect(fitOf(wrapper).hidden).toEqual(['price']);
  });

  it('measures the box as it mounts', async () => {
    box.width = ALL - 1;
    expect(fitOf(await mounted()).hidden).toEqual(['notes']);
  });

  it('keeps every column while they all fit', async () => {
    box.width = ALL;
    expect(fitOf(await mounted()).hidden).toEqual([]);
  });

  it('gives up the column with the highest priority number first, one at a time, as the box narrows', async () => {
    box.width = ALL;
    const wrapper = await mounted();
    await resize(ALL - 1);
    expect(fitOf(wrapper).hidden).toEqual(['notes']);
    await resize(128 + 80 + 52 + EXPAND_CELL_PX);
    expect(fitOf(wrapper).hidden).toEqual(['price', 'notes']);
    await resize(ALL);
    expect(fitOf(wrapper).hidden).toEqual([]);
  });

  it('counts the expand arrow’s cell only once something goes under the row', async () => {
    box.width = ALL;
    const wrapper = await mounted();
    // Without the arrow one column fewer fits exactly; with it, another one has to go.
    await resize(ALL - 80);
    expect(fitOf(wrapper).hidden).toEqual(['price', 'notes']);
  });

  it('reads rem by the page’s root font size, so a larger interface size gives up columns sooner', async () => {
    box.width = ALL;
    const wrapper = await mounted();
    document.documentElement.style.fontSize = '20px';
    await resize(ALL);
    expect(fitOf(wrapper).hidden.length).toBeGreaterThan(0);
  });

  it('takes the fixed cells into account', async () => {
    box.width = ALL;
    const wrapper = await mounted({ fixed: 52 + 44 });
    expect(fitOf(wrapper).hidden).toEqual(['price', 'notes']);
    await wrapper.setProps({ fixed: 52 });
    expect(fitOf(wrapper).hidden).toEqual([]);
  });
});

/** The window the table is on: a phone is 640 px or less. */
function onPhone(phone: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ media: query, matches: phone, addEventListener: () => {}, removeEventListener: () => {} }));
}

/** Lets the table paint, measure what it painted and fit itself again, as often as that takes. */
async function settled(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const actionsPxOf = (wrapper: ReturnType<typeof mount>) => Number(wrapper.attributes('data-actions-px'));
const foldedOf = (wrapper: ReturnType<typeof mount>) => wrapper.attributes('data-folded') === 'true';

// The table on a phone: its box is 356px (a 390px window less the page's gutters and the table's border); a name
// without its own width, a status and an amount of 4.5rem (72px) and a date of 5.5rem (88px).
const PHONE_BOX = 356;
const LIST: DataTableColumn<object>[] = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', minWidth: '4.5rem', priority: 1 },
  { key: 'amount', label: 'Amount', minWidth: '4.5rem', priority: 2 },
  { key: 'date', label: 'Date', minWidth: '5.5rem', priority: 3 },
];
const WIDE_LIST = LIST.map((column, index) => (index === 1 || index === 2 ? { ...column, minWidth: '5.5rem' } : column));
const cellPx = (controls: number[]) => controls.reduce((sum, w) => sum + w, 0) + 4 * (controls.length - 1) + 2 * 8;
// Two icon buttons, or «⋮» alone once they fold.
const TWO_ICONS = { buttons: [44, 44], folded: [44] };
const TWO_ICONS_ESTIMATE = { buttons: cellPx([44, 44]), folded: cellPx([44]) };

describe('useColumnFit: the name on a phone', () => {
  beforeEach(() => {
    box.observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps 6rem instead of 8rem, so a data column fits beside it where a desk keeps only the name', async () => {
    const columns = [{ key: 'name', label: 'Name' }, COLUMNS[1]];
    box.width = 96 + 80 + 52;
    onPhone(true);
    expect(fitOf(await mounted({ columns }))).toEqual({ shown: ['name', 'sku'], hidden: [] });
    onPhone(false);
    expect(fitOf(await mounted({ columns }))).toEqual({ shown: ['name'], hidden: ['sku'] });
  });
});

describe('useColumnFit: no column breaks inside a word', () => {
  beforeEach(() => {
    box.observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
      return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps room for the widest word of the names on screen: a data column leaves before the name splits a word', async () => {
    box.width = ALL;
    // «Electrodomésticos» is 17 characters (136px), wider than the 8rem (128px) the name keeps.
    expect(fitOf(await mounted({ names: ['Té', 'Hamburguesa'] })).hidden).toEqual([]);
    expect(fitOf(await mounted({ names: ['Té', 'Electrodomésticos'] })).hidden).toEqual(['notes']);
  });

  it('on a phone too, where the name keeps less room, but a word of it never leaves the name alone in the table', async () => {
    const columns = [{ key: 'name', label: 'Name' }, COLUMNS[1]];
    box.width = 96 + 80 + 52;
    onPhone(true);
    expect(fitOf(await mounted({ columns, names: ['Croissant'] })).hidden).toEqual([]);
    expect(fitOf(await mounted({ columns, names: ['Administración general'] })).hidden).toEqual([]);
    // A file name is one word wider than the whole row: the most important column stays and the word breaks. The box
    // holds the fixed cells, the arrow, the name and the status, and nothing more.
    box.width = 52 + 44 + 96 + 72;
    expect(fitOf(await mounted({ columns: LIST, names: ['IMG_20261209_204133_ticket.jpg'] }))).toEqual({ shown: ['name', 'status'], hidden: ['amount', 'date'] });
  });

  it('a data column keeps room for the widest word of a text that wraps in it: a less important column leaves first', async () => {
    box.width = ALL;
    // «Confirmación» is 12 characters (96px), wider than the 5rem (80px) the SKU keeps.
    expect(fitOf(await mounted({ values: [{ sku: 'Pendiente' }] })).hidden).toEqual([]);
    expect(fitOf(await mounted({ values: [{ sku: 'Confirmación pendiente' }] })).hidden).toEqual(['notes']);
  });
});

describe('useColumnFit: the row actions', () => {
  beforeEach(() => {
    box.width = 0;
    box.observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return Number(this.dataset.w ?? 0);
    });
    onPhone(false);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('take the room they measure once painted, not an estimate: a long label never covers the column before it', async () => {
    // A pinned «View the invoice» keeps its button folded or not, and measures 163px; the estimate keeps 112px.
    box.width = 128 + 3 * 80 + cellPx([112]);
    const wrapper = mount(Host, { props: { fixed: 0, actions: { buttons: cellPx([112]), folded: cellPx([112]) } }, attachTo: document.body });
    await settled();
    expect(actionsPxOf(wrapper)).toBe(cellPx([112]));
    expect(fitOf(wrapper).hidden).toEqual([]);
    await wrapper.setProps({ cells: { buttons: [163], folded: [163] } });
    await settled();
    expect(actionsPxOf(wrapper)).toBe(cellPx([163]));
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku'], hidden: ['price', 'notes'] });
    expect(128 + 80 + EXPAND_CELL_PX + actionsPxOf(wrapper)).toBeLessThanOrEqual(box.width);
    wrapper.unmount();
  });

  it('on a phone, fold into «⋮» when their buttons take the room of the first data column', async () => {
    onPhone(true);
    box.width = PHONE_BOX;
    // With a checkbox (44px), the name, two icon buttons and the arrow leave no room for a 5.5rem column.
    const wrapper = mount(Host, { props: { columns: WIDE_LIST, fixed: 44, actions: TWO_ICONS_ESTIMATE, cells: TWO_ICONS }, attachTo: document.body });
    await settled();
    expect(foldedOf(wrapper)).toBe(true);
    expect(actionsPxOf(wrapper)).toBe(cellPx([44]));
    expect(fitOf(wrapper).shown).toEqual(['name', 'status']);
    wrapper.unmount();
  });

  it('on a phone, fold when that lets a second, short column in: a status and an amount beside the name', async () => {
    onPhone(true);
    box.width = PHONE_BOX;
    const wrapper = mount(Host, { props: { columns: LIST, fixed: 0, actions: TWO_ICONS_ESTIMATE, cells: TWO_ICONS }, attachTo: document.body });
    await settled();
    expect(foldedOf(wrapper)).toBe(true);
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'status', 'amount'], hidden: ['date'] });
    wrapper.unmount();
  });

  it('keep their buttons when folding would show no more columns, and with one icon button', async () => {
    onPhone(true);
    box.width = PHONE_BOX;
    const wide = mount(Host, { props: { columns: WIDE_LIST, fixed: 0, actions: TWO_ICONS_ESTIMATE, cells: TWO_ICONS }, attachTo: document.body });
    const lone = mount(Host, { props: { columns: LIST, fixed: 44, actions: { buttons: cellPx([44]), folded: cellPx([44]) } }, attachTo: document.body });
    await settled();
    expect(fitOf(wide).shown).toEqual(['name', 'status']);
    expect([foldedOf(wide), foldedOf(lone)]).toEqual([false, false]);
    [wide, lone].forEach((wrapper) => wrapper.unmount());
  });

  it('fold off a phone too when that lets a data column in, and keep their buttons once every column fits beside them', async () => {
    box.width = PHONE_BOX;
    const wrapper = mount(Host, { props: { columns: LIST, fixed: 44, actions: TWO_ICONS_ESTIMATE, cells: TWO_ICONS }, attachTo: document.body });
    await settled();
    expect(foldedOf(wrapper)).toBe(true);
    expect(fitOf(wrapper).shown).toEqual(['name', 'status']);
    await resize(128 + 2 * 72 + 88 + 44 + cellPx([44, 44]));
    await settled();
    expect(foldedOf(wrapper)).toBe(false);
    expect(fitOf(wrapper).hidden).toEqual([]);
    wrapper.unmount();
  });

  it('settle after one try when folded they measure wider than estimated and so show no more columns', async () => {
    onPhone(true);
    box.width = PHONE_BOX;
    // A pinned «Pay» keeps its labelled button when the rest fold: «⋮» does not make room after all.
    const cells = { buttons: [44, 44], folded: [96, 44] };
    const wrapper = mount(Host, { props: { columns: WIDE_LIST, fixed: 44, actions: TWO_ICONS_ESTIMATE, cells }, attachTo: document.body });
    await settled();
    expect(foldedOf(wrapper)).toBe(false);
    expect(actionsPxOf(wrapper)).toBe(cellPx([44, 44]));
    box.observers.fire();
    await settled();
    expect(foldedOf(wrapper)).toBe(false);
    wrapper.unmount();
  });

  it('keep the room of «⋮» and its padding, 44px and 8px, while no row on screen shows an action', async () => {
    box.width = ALL;
    const wrapper = await mounted({ actions: { buttons: 0, folded: 0 } });
    expect(actionsPxOf(wrapper)).toBe(44 + 8);
    await wrapper.setProps({ actions: { buttons: 30, folded: 30 } });
    await settled();
    expect(actionsPxOf(wrapper)).toBe(44 + 8);
  });

  it('reserve nothing apart from the fixed cells for a table without row actions', async () => {
    box.width = ALL;
    const wrapper = await mounted({ actions: null });
    expect(actionsPxOf(wrapper)).toBe(0);
    expect(fitOf(wrapper).hidden).toEqual([]);
  });
});

describe('useColumnFit: how wide each column in the table is', () => {
  // The name is the record's identity: 8rem, its icon tile and the gap after it (184px); the data columns 5rem.
  const IDENTITY = [{ ...COLUMNS[0], minWidth: undefined, identity: { icon: () => undefined } }, ...COLUMNS.slice(1)];
  const NAME_MIN = 184;
  const widthsOf = (wrapper: ReturnType<typeof mount>): Record<string, number> => JSON.parse(wrapper.attributes('data-widths') ?? '{}');

  beforeEach(() => {
    box.observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
    // Each cell's content laid out whole: 8px a character.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { width: (this.textContent ?? '').length * 8 } as DOMRect;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** Every word and every box measure 8px a character; each box starts at its cell's left edge, so nothing stands
   *  beside the name's lines. */
  function measureText(): void {
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
      return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { width: (this.textContent ?? '').length * 8, left: 0 } as DOMRect;
    });
  }

  it('says nothing while the box is not laid out, so each column keeps its declared minimum', async () => {
    box.width = 0;
    expect(widthsOf(await mounted({ columns: IDENTITY, values: [{ sku: 'SKU-100045-A' }] }))).toEqual({});
  });

  it('gives a short value what it needs over its minimum and the rest to the identity', async () => {
    box.width = 1280;
    // «SKU-100045-A» is 12 characters: 96px, over its 5rem (80px).
    expect(widthsOf(await mounted({ columns: IDENTITY, values: [{ sku: 'SKU-100045-A', price: '2,00 €' }] }))).toEqual({ sku: 96, price: 80, notes: 80 });
  });

  it('shares only the room the fixed cells, the row actions and the expand arrow leave', async () => {
    // 10px over the minimums once the 52px of fixed cells are out: the SKU gets them, not the 16 it asks for.
    box.width = NAME_MIN + 3 * 80 + 52 + 10;
    expect(widthsOf(await mounted({ columns: IDENTITY, values: [{ sku: 'SKU-100045-A' }] }))).toEqual({ sku: 90, price: 80, notes: 80 });
    box.width = NAME_MIN + 3 * 80 + 52 + 10 + 64;
    expect(widthsOf(await mounted({ columns: IDENTITY, actions: { buttons: 64, folded: 44 }, values: [{ sku: 'SKU-100045-A' }] }))).toEqual({ sku: 90, price: 80, notes: 80 });
    // Without the notes, the expand arrow's 44px come out of the room too.
    box.width = NAME_MIN + 2 * 80 + 52 + 44 + 10;
    const narrow = await mounted({ columns: IDENTITY, values: [{ sku: 'SKU-100045-A' }] });
    expect(fitOf(narrow).hidden).toEqual(['notes']);
    expect(widthsOf(narrow)).toEqual({ sku: 90, price: 80 });
  });

  it('keeps the room the widest word of the name needs before a data column grows into it', async () => {
    measureText();
    // A word of 32 characters is 256px, 72 over the name's minimum: the box holds it and the minimums, nothing more,
    // so the SKU stays at its minimum instead of growing into the word.
    box.width = 256 + 3 * 80 + 52;
    const wrapper = await mounted({ columns: IDENTITY, names: ['Supercalifragilísticoespialidoso'], values: [{ sku: 'SKU-100045-A' }] });
    expect(fitOf(wrapper).hidden).toEqual([]);
    expect(widthsOf(wrapper)).toEqual({ sku: 80, price: 80, notes: 80 });
  });

  it('a figure, in a column aligned to the right, is never cut: a less important column leaves first', async () => {
    measureText();
    const columns = IDENTITY.map((column) => (column.key === 'price' ? { ...column, align: 'right' as const } : column));
    // The same box as above, where the SKU stays at its minimum: the price, 11 characters (88px), needs 8px over its
    // 5rem, so the least important column leaves before the figure is cut, and the name keeps its word.
    box.width = 256 + 3 * 80 + 52;
    const wrapper = await mounted({ columns, names: ['Supercalifragilísticoespialidoso'], values: [{ sku: 'SKU-100045-A', price: '12.345,99 €' }] }, { onPage: true });
    expect(fitOf(wrapper).hidden).toEqual(['notes']);
    expect(widthsOf(wrapper)).toEqual({ sku: 96, price: 88 });
    wrapper.unmount();
  });

  it.each([['figure', { align: 'right' as const }, '12.345,99 €'], ['day with its time', { cellType: 'dateTime' as const }, '27/11, 6:39']])(
    'beside the name, the last column keeps its %s whole: the name gives up the room it asks over its minimum', async (_, own, text) => {
    measureText();
    const columns = [IDENTITY[0], { ...COLUMNS[2], ...own }];
    // Its 11 characters need 8px over the price's 5rem and the box has 4 over the minimums: the price stays, whole.
    box.width = NAME_MIN + 80 + 52 + 4;
    const wrapper = await mounted({ columns, values: [{ price: text }] }, { onPage: true });
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'price'], hidden: [] });
    expect(widthsOf(wrapper)).toEqual({ price: 88 });
    wrapper.unmount();
  });

  it('a name wider than the row breaks anyway, so the column left beside it still grows to show its content', async () => {
    measureText();
    // The word is 640px and the box leaves the name and the SKU 40px over their minimums: the SKU takes its 16.
    box.width = NAME_MIN + 80 + 52 + EXPAND_CELL_PX + 40;
    const wrapper = await mounted({ columns: IDENTITY, names: ['A'.repeat(80)], values: [{ sku: 'SKU-100045-A' }] });
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku'], hidden: ['price', 'notes'] });
    expect(widthsOf(wrapper)).toEqual({ sku: 96 });
    expect(JSON.parse(wrapper.attributes('data-tight') ?? '[]'), 'only the name is short of room').toEqual(['name']);
  });

  it('a first column that is not an identity, as a date, takes its share of what is left, not all of it', async () => {
    box.width = 1052;
    const columns = [{ key: 'date', label: 'Date', minWidth: '5rem' }, ...COLUMNS.slice(1)];
    // 80 + 3 × 80 = 320px of 1000: every column grows in proportion, to 250px.
    expect(widthsOf(await mounted({ columns, values: [{ date: '06/12/2026', sku: 'SKU-1' }] }))).toEqual({ sku: 250, price: 250, notes: 250 });
  });

  it('tells the columns in the table whose cells do not show whole, and none while the box is not laid out', async () => {
    const tightOf = async (px: number) => {
      box.width = px;
      const wrapper = await mounted({ columns: IDENTITY, values: [{ sku: 'SKU-100045-A', price: '1.234,00 €' }] });
      return JSON.parse(wrapper.attributes('data-tight') ?? '[]');
    };
    expect(await tightOf(1280)).toEqual([]);
    expect(await tightOf(NAME_MIN + 3 * 80 + 52 + 10)).toEqual(['sku']);
    expect(await tightOf(0)).toEqual([]);
  });

  it('measuring again gives the same widths and the same columns', async () => {
    box.width = 900;
    const wrapper = await mounted({ columns: IDENTITY, values: [{ sku: 'SKU-100045-A', notes: 'A note far longer than any column would hold' }] });
    const first = { widths: widthsOf(wrapper), fit: fitOf(wrapper) };
    for (let pass = 0; pass < 2; pass += 1) {
      box.observers.fire();
      await nextTick();
      await nextTick();
      expect({ widths: widthsOf(wrapper), fit: fitOf(wrapper) }).toEqual(first);
    }
    // The notes stop at 20rem (320px), and the name keeps the rest.
    expect(first.widths).toEqual({ sku: 96, price: 80, notes: 320 });
  });
});

describe('useColumnFit: a text shows whole in the table or waits under the row', () => {
  const widthsOf = (wrapper: ReturnType<typeof mount>): Record<string, number> => JSON.parse(wrapper.attributes('data-widths') ?? '{}');
  const tightOf = (wrapper: ReturnType<typeof mount>): string[] => JSON.parse(wrapper.attributes('data-tight') ?? '[]');
  // «T3 (ZZA4-Terraza cubierta)», a table and its zone: 26 characters, 208px on one line.
  const TABLE = 'T3 (ZZA4-Terraza cubierta)';

  beforeEach(() => {
    box.width = 0;
    box.observers = mockResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.width);
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
      return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { width: (this.textContent ?? '').length * 8, left: 0 } as DOMRect;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('the least important column goes under the row before a text in the table is cut', async () => {
    // At their 5rem every column fits; the table's 208px do not beside the price and the notes, with the arrow.
    box.width = 128 + 208 + 80 + 52 + EXPAND_CELL_PX;
    const wrapper = await mounted({ values: [{ sku: TABLE, price: '2 €', notes: 'Soon' }] }, { onPage: true });
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku', 'price'], hidden: ['notes'] });
    expect(widthsOf(wrapper)).toEqual({ sku: 208, price: 80 });
    expect(tightOf(wrapper)).toEqual([]);
    wrapper.unmount();
  });

  it('the column that left comes back once the box shows every text whole', async () => {
    box.width = 128 + 208 + 80 + 52 + EXPAND_CELL_PX;
    const wrapper = await mounted({ values: [{ sku: TABLE, price: '2 €', notes: 'Soon' }] }, { onPage: true });
    await resize(128 + 208 + 2 * 80 + 52);
    expect(fitOf(wrapper).hidden).toEqual([]);
    await resize(128 + 208 + 2 * 80 + 51);
    expect(fitOf(wrapper).hidden).toEqual(['notes']);
    wrapper.unmount();
  });

  it('beside the name, the last column stays: a text takes what the name leaves at its minimum and what its names do not use', async () => {
    const columns = [COLUMNS[0], COLUMNS[1]];
    // A phone's row: 236px for the name's 128 and the table's 208. The name «Té» uses 16 of its 128, so the table
    // shows whole; «Hamburguesa» uses 88, and the table keeps 148 of its 208, cut, but in the table.
    box.width = 52 + 236;
    const short = await mounted({ columns, names: ['Té'], values: [{ sku: TABLE }] }, { onPage: true });
    expect(fitOf(short)).toEqual({ shown: ['name', 'sku'], hidden: [] });
    expect([widthsOf(short), tightOf(short)]).toEqual([{ sku: 208 }, []]);
    short.unmount();
    const long = await mounted({ columns, names: ['Hamburguesa'], values: [{ sku: TABLE }] }, { onPage: true });
    expect(fitOf(long)).toEqual({ shown: ['name', 'sku'], hidden: [] });
    expect([widthsOf(long), tightOf(long)]).toEqual([{ sku: 148 }, ['sku']]);
    long.unmount();
  });

  it('beside the name, the last column’s text leaves the name its widest word, and takes the rest', async () => {
    const columns = [{ key: 'name', label: 'Name' }, COLUMNS[1]];
    // On a phone the name keeps 6rem (96px); its word «restaurant.food» is 120. With the table's own 5rem beside it the
    // word fits, so the name keeps 120 and the table the 116 left of the row's 236.
    onPhone(true);
    box.width = 52 + 236;
    const wrapper = await mounted({ columns, names: ['restaurant.food'], values: [{ sku: TABLE }] }, { onPage: true });
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku'], hidden: [] });
    expect(widthsOf(wrapper)).toEqual({ sku: 116 });
    wrapper.unmount();
  });

  it('a text longer than a column grows, a description, keeps 20rem and the table shortens the rest with «…»', async () => {
    // 45 characters, 360px: past the 320px of 20rem, so the notes keep 320 and the price, less important, leaves.
    const note = 'Reservas de la terraza cubierta para grupos.';
    const columns = COLUMNS.map((column) => (column.key === 'notes' ? { ...column, priority: 1 } : column));
    box.width = 128 + 2 * 80 + 320 + 52;
    const wrapper = await mounted({ columns, values: [{ sku: 'T3', price: '2 €', notes: note }] }, { onPage: true });
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku', 'price', 'notes'], hidden: [] });
    await resize(128 + 2 * 80 + 320 + 51);
    expect(fitOf(wrapper)).toEqual({ shown: ['name', 'sku', 'notes'], hidden: ['price'] });
    wrapper.unmount();
  });

  it('a slot that lays out its own content keeps the room of its widest word, not of its whole text', async () => {
    const columns = COLUMNS.map((column) => (column.key === 'sku' ? { ...column, cell: 'table' } : column));
    box.width = 128 + 208 + 80 + 52 + EXPAND_CELL_PX;
    const wrapper = await mounted({ columns, values: [{ sku: TABLE, price: '2 €', notes: 'Soon' }] }, { onPage: true });
    expect(fitOf(wrapper).hidden).toEqual([]);
    wrapper.unmount();
  });
});
