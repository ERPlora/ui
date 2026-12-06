// How wide each column of the table is, with the rows as a browser paints them: a data column as wide as its content
// before the first column grows, and the same columns in the table as their minimum widths decide.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearLayout, columnHeaders, layOutBox, resize } from '../../testing/dataTable';
import { clearPage, mountTable, settle, type Table } from './__tests__/harness';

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
const product = (name: string, sku = 'SKU-1') => ({ id: name, name, sku, stock: 3, cost: 1, price: 2, sales: 9, margin: 50, category: 'Drinks', provider: 'Norte', status: 'Active' });
const ROWS = [product('Agua mineral', 'SKU-100045'), product('Champán (caja)'), product('Tostada con tomate')];

beforeEach(() => {
  // happy-dom lays nothing out: a text is 8px a character, a word of the name as much as a cell's content laid out
  // whole, and the components' styles add no padding.
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    return [{ width: this.toString().length * 8 }] as unknown as DOMRectList;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { width: (this.textContent ?? '').trim().length * 8 } as DOMRect;
  });
});

afterEach(() => {
  clearLayout();
  vi.restoreAllMocks();
  clearPage();
});

async function mounted(props: Record<string, unknown>): Promise<Table> {
  const t = mountTable({ actions: EDIT_AND_MORE, ...props }, { attachTo: document.body });
  await settle();
  await settle();
  return t;
}

/** The width each column in the table declares, by key, the first one (which takes the rest) left out. */
function colWidths(t: Table): Record<string, string> {
  const root = t.element as HTMLElement;
  const keys = [...root.querySelectorAll<HTMLElement>('thead th[data-column]')].map((th) => th.dataset.column ?? '');
  const cols = [...root.querySelectorAll<HTMLElement>('.data-table__table > colgroup > col')];
  return Object.fromEntries(keys.slice(1).map((key, index) => [key, cols[index + 1]?.style.width ?? '']));
}

describe('a data column is as wide as its content before the name grows', () => {
  it('at 1280 px a short value is not cut: «SKU-100045» (80px) gets more than its 4rem', async () => {
    layOutBox(1238, 1280);
    const t = await mounted({ rows: ROWS, columns: PRODUCTS });
    expect(colWidths(t)).toMatchObject({ sku: '80px', stock: '72px', category: '100px', status: '100px' });
  });

  it('a first column that is not a name, as a date, takes its share of the free room, not all of it', async () => {
    layOutBox(1280, 1280);
    const columns = [
      { key: 'date', label: 'Date' },
      { key: 'total', label: 'Total' },
      { key: 'status', label: 'Status' },
    ];
    const t = await mounted({ rows: [{ id: '1', date: '06/12/2026', total: '12,50 €', status: 'Paid' }], columns, actions: [] });
    // The date keeps 8rem and the others 5.5rem: the 976px left are spread in that proportion, not given to the date.
    expect(colWidths(t)).toEqual({ total: '370px', status: '370px' });
  });

  it('measuring again gives the same widths and the same columns', async () => {
    layOutBox(1238, 1280);
    const t = await mounted({ rows: ROWS, columns: PRODUCTS });
    const first = { widths: colWidths(t), headers: columnHeaders(t) };
    await resize(1238);
    await settle();
    expect({ widths: colWidths(t), headers: columnHeaders(t) }).toEqual(first);
    await resize(1238);
    expect({ widths: colWidths(t), headers: columnHeaders(t) }).toEqual(first);
  });
});

describe('the ten columns at the three sizes stay what their minimum widths decide', () => {
  it('a phone keeps the name, the stock and the price; a tablet seven columns; a desk all of them', async () => {
    const at = async (box: number, window: number) => {
      layOutBox(box, window);
      const t = await mounted({ rows: ROWS, columns: PRODUCTS, actions: [] });
      const headers = columnHeaders(t);
      t.unmount();
      clearLayout();
      return headers;
    };
    expect(await at(356, 390)).toEqual(['Product', 'Stock', 'Price']);
    expect(await at(778, 820)).toEqual(['Product', 'SKU', 'Stock', 'Cost', 'Price', 'Category', 'Status']);
    expect(await at(1238, 1280)).toEqual(PRODUCTS.map((column) => column.label));
  });
});
