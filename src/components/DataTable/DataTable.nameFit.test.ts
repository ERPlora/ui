// What the first column keeps beside the data columns, with the row actions as a phone and a desk paint them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearLayout, columnHeaders, layOutBox } from '../../testing/dataTable';
import { clearPage, mountTable, settle } from './__tests__/harness';
import { syllablesOf } from './nameSyllables';

const EDIT_AND_MORE = [
  { id: 'edit', label: 'Edit', icon: 'create-outline' },
  { id: 'delete', label: 'Delete', icon: 'trash-outline', menuOnly: true },
];

// A product list of ten columns: the name with its icon, then data columns with their own widths and priorities.
const PRODUCTS = [
  { key: 'name', label: 'Product', identity: { icon: () => 'ion:cart-outline', subtitle: (row: { sku: string }) => row.sku } },
  { key: 'sku', label: 'SKU', minWidth: '4rem', priority: 1 },
  { key: 'stock', label: 'Stock', minWidth: '4.5rem', priority: 0 },
  { key: 'cost', label: 'Cost', minWidth: '4.9rem', priority: 3 },
  { key: 'price', label: 'Price', minWidth: '5rem', priority: 0 },
  { key: 'sales', label: 'Sales', minWidth: '5rem', priority: 3 },
  { key: 'margin', label: 'Margin', minWidth: '5rem', priority: 3 },
  { key: 'category', label: 'Category', minWidth: '6.25rem', priority: 2 },
  { key: 'provider', label: 'Provider', minWidth: '8.75rem', priority: 3 },
  { key: 'status', label: 'Status', minWidth: '6.25rem', priority: 1 },
];
const product = (name: string) => ({ id: name, name, sku: 'SKU-1', stock: 3, cost: 1, price: 2, sales: 9, margin: 50, category: 'Drinks', provider: 'Norte', status: 'Active' });

// Three columns: a name painted by the page's slot (its text and its code), a status of 10rem and a price.
const THREE = [
  { key: 'name', label: 'Product', cell: 'name' },
  { key: 'status', label: 'Status', minWidth: '10rem' },
  { key: 'price', label: 'Price', align: 'right' },
];
const NAME_SLOT = { name: '<template #name="{ value, row }"><strong>{{ value }}</strong><span>{{ row.sku }}</span></template>' };

beforeEach(() => {
  // happy-dom lays nothing out: a run of text is 8px a character.
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    return [{ width: this.toString().replaceAll('\u00AD', '').length * 8 }] as unknown as DOMRectList;
  });
});

afterEach(() => {
  clearLayout();
  vi.restoreAllMocks();
  clearPage();
});

async function painted(props: Record<string, unknown>, slots: Record<string, string> = {}, locale: 'en' | 'es' = 'en') {
  const t = mountTable({ actions: EDIT_AND_MORE, ...props }, { attachTo: document.body, slots, locale });
  await settle();
  await settle();
  return t;
}

async function shown(props: Record<string, unknown>, slots: Record<string, string> = {}): Promise<string[]> {
  return columnHeaders(await painted(props, slots));
}

const SOFT_HYPHEN = '\u00AD';

/** The names as the table paints them, once the syllables of their language have loaded: where a word does not fit,
 *  with a soft hyphen at each syllable, the only place a browser breaks it, with a hyphen, dictionary or not. */
async function namesPainted(rows: ReturnType<typeof product>[], locale: 'en' | 'es' = 'en'): Promise<string[]> {
  const t = await painted({ rows, columns: PRODUCTS }, {}, locale);
  await syllablesOf(locale);
  await settle();
  return t.findAll('.data-table__identity-title').map((title) => title.text());
}

async function hyphenates(rows: ReturnType<typeof product>[]): Promise<boolean> {
  return (await namesPainted(rows)).some((name) => name.includes(SOFT_HYPHEN));
}

describe('the name beside the data columns', () => {
  it('at 820 px the name keeps its icon and room for a name: the least important data columns leave first', async () => {
    layOutBox(778, 820);
    const rows = ['Croissant', 'Champán (caja)', 'Tostada con tomate'].map(product);
    // «Edit» folds into «⋮»: that lets the cost in.
    expect(await shown({ rows, columns: PRODUCTS })).toEqual(['Product', 'SKU', 'Stock', 'Cost', 'Price', 'Category', 'Status']);
  });

  it('a word of the name wider than that room makes one more data column leave, instead of breaking the word', async () => {
    layOutBox(778, 820);
    // A word of 32 characters is 256px, more than the 8rem and the icon (184px) the name keeps.
    const rows = ['Croissant', 'Supercalifragilísticoespialidoso'].map(product);
    expect(await shown({ rows, columns: PRODUCTS })).toEqual(['Product', 'SKU', 'Stock', 'Price', 'Category', 'Status']);
  });

  it('on a 390 px phone, three columns: the actions fold into «⋮» and the 10rem status fits beside the name', async () => {
    layOutBox(356, 390);
    const rows = ['Agua mineral', 'Champán (caja)'].map(product);
    expect(await shown({ rows, columns: THREE }, NAME_SLOT)).toEqual(['Product', 'Status']);
  });

  it('a status a page paints at the default minimum keeps its widest word: the least important column leaves first', async () => {
    // The name 8rem (128px), a status and two 5rem columns, the arrow 44px once one of them leaves.
    layOutBox(128 + 88 + 2 * 80, 820);
    const columns = [
      { key: 'name', label: 'Name' },
      { key: 'status', label: 'Status', cell: 'status', priority: 1 },
      { key: 'price', label: 'Price', minWidth: '5rem', priority: 2 },
      { key: 'notes', label: 'Notes', minWidth: '5rem', priority: 3 },
    ];
    const pill = { status: '<template #status="{ value }"><span class="status-pill"><span class="status-pill__label">{{ value }}</span></span></template>' };
    const row = (status: string) => ({ id: status, name: 'Té', status, price: '2 €', notes: 'Soon' });
    expect(await shown({ rows: [row('Pagada')], columns, actions: [] }, pill)).toEqual(['Name', 'Status', 'Price', 'Notes']);
    clearPage();
    // «Confirmación» is 12 characters (96px), wider than the 5.5rem (88px) a column keeps by default.
    expect(await shown({ rows: [row('Confirmación pendiente')], columns, actions: [] }, pill)).toEqual(['Name', 'Status', 'Price']);
  });

  it('on a phone, two lesser columns that fit beside the row buttons never take the place of the status that fits once they fold', async () => {
    layOutBox(356, 390);
    const columns = [THREE[0], { ...THREE[1], priority: 1 }, { key: 'units', label: 'U', minWidth: '3rem', priority: 5 }, { key: 'boxes', label: 'B', minWidth: '3rem', priority: 6 }];
    const rows = ['Agua mineral', 'Champán (caja)'].map((name) => ({ ...product(name), units: 1, boxes: 2 }));
    expect(await shown({ rows, columns }, NAME_SLOT)).toEqual(['Product', 'Status']);
  });

  it('on a phone, a name with a long word never stays alone: the status keeps its place beside it', async () => {
    layOutBox(356, 390);
    const rows = ['Agua mineral', 'Administración general'].map(product);
    expect(await shown({ rows, columns: THREE }, NAME_SLOT)).toEqual(['Product', 'Status']);
  });

  it('on a phone, a name of one word longer than the row keeps the most important column beside it', async () => {
    layOutBox(356, 390);
    const rows = ['Croissant', 'IMG_20261209_204133_ticket.jpg'].map(product);
    expect(await shown({ rows, columns: PRODUCTS })).toEqual(['Product', 'Stock']);
  });

  it('beside the last column, a word of the name that does not fit breaks at a syllable, with a hyphen, never at any letter', async () => {
    layOutBox(356, 390);
    // A word of 32 characters is 256px, more than the name keeps beside the stock on a phone.
    expect(await hyphenates(['Agua mineral', 'Supercalifragilísticoespialidoso'].map(product))).toBe(true);
    clearPage();
    expect(await hyphenates(['Croissant', 'IMG_20261209_204133_ticket.jpg'].map(product))).toBe(true);
  });

  it('the syllables are those of the page\'s language, in any browser: a Spanish name breaks as Spanish does', async () => {
    layOutBox(356, 390);
    // The 32 characters of the first are 256px: beside the stock it does not fit, and every name gets its syllables.
    const names = await namesPainted(['Supercalifragilísticoespialidoso', 'Distribuciones Hosteleras del Mediterráneo SA'].map(product), 'es');
    expect(names).toEqual([
      ['Su', 'per', 'ca', 'li', 'fra', 'gi', 'lís', 'ti', 'coes', 'pia', 'li', 'do', 'so'].join(SOFT_HYPHEN),
      ['Dis', 'tri', 'bu', 'cio', 'nes Hos', 'te', 'le', 'ras del Me', 'di', 'te', 'rrá', 'neo SA'].join(SOFT_HYPHEN),
    ]);
  });

  it('a name whose words fit, or fit once a less important column leaves, wraps between words without hyphens', async () => {
    layOutBox(356, 390);
    expect(await hyphenates(['Agua mineral', 'Café solo'].map(product))).toBe(false);
    clearPage();
    layOutBox(778, 820);
    expect(await hyphenates(['Croissant', 'Supercalifragilísticoespialidoso'].map(product))).toBe(false);
  });
});
