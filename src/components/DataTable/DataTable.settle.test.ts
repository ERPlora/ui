// The table measures its cells, sets the column widths, and the new widths lay the cells out again: the measure must
// not read the width it has just given, or the widths creep a few pixels on every pass. A browser in miniature plays
// the layout here, since happy-dom lays nothing out.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { clearLayout, layOutBox, resize } from '../../testing/dataTable';
import { clearPage, mountTable, settle, type Table } from './__tests__/harness';

const CHAR_PX = 8;
const BOX_PX = 700;

/** How wide a node paints with nothing wrapped or cut: a text 8px a character, an element its `data-w`, or its parts
 *  side by side. */
function wholePx(node: Node): number {
  if (node instanceof Text) return node.data.trim().length * CHAR_PX;
  if (!(node instanceof HTMLElement)) return 0;
  if (node.dataset.w) return Number(node.dataset.w);
  return [...node.childNodes].reduce((sum, child) => sum + wholePx(child), 0);
}

/** The width the table gives a cell: its column's `col`, or what the others leave to the first column. */
function columnPx(cell: HTMLElement): number {
  const cols = [...(cell.closest('table')?.querySelectorAll<HTMLElement>('colgroup > col') ?? [])];
  const widths = cols.map((col) => parseFloat(col.style.width) || 0);
  const index = [...(cell.parentElement?.children ?? [])].indexOf(cell);
  return index === 0 ? BOX_PX - widths.slice(1).reduce((sum, px) => sum + px, 0) : widths[index];
}

/** As a browser lays an element out: a cell's content and a slot that fills it take the cell's width; anything else is
 *  as wide as its content, the cell at most. While the box carries `data-measuring`, every content is whole. */
function paintedPx(el: Element): number {
  const cell = el.closest<HTMLElement>('[data-column]');
  if (!(el instanceof HTMLElement) || !cell || el === cell) return 0;
  if (el.closest('[data-measuring]')) return wholePx(el);
  const fills = el.classList.contains('data-table__cell-content') || el.classList.contains('data-table__text') || 'fill' in el.dataset;
  return fills ? columnPx(cell) : Math.min(wholePx(el), columnPx(cell));
}

function layOutCells(): void {
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    return [{ width: this.toString().trim().length * CHAR_PX }] as unknown as DOMRectList;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return paintedPx(this);
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { width: paintedPx(this), height: 0, x: 0, y: 0, top: 0, left: 0, right: paintedPx(this), bottom: 0 } as DOMRect;
  });
}

const widths = (t: Table): string =>
  [...(t.element as HTMLElement).querySelectorAll<HTMLElement>('.data-table__table > colgroup > col')].map((col) => col.style.width).join('|');

/** How many times the widths change until a pass leaves them as they are, the browser reporting each relayout. */
async function passesToSettle(t: Table): Promise<number> {
  let passes = 0;
  for (let last = widths(t); passes < 20; passes++) {
    await resize(BOX_PX);
    await settle();
    if (widths(t) === last) return passes;
    last = widths(t);
  }
  return passes;
}

const COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'service', label: 'Service', cell: 'fill' },
  { key: 'status', label: 'Status', cell: 'chip' },
  { key: 'note', label: 'Note' },
];
const ROW = { id: '1', date: '06/12/2026', service: 'Cut and blow-dry', status: 'Paid', note: 'Comes with her daughter at four' };
const SLOTS = {
  fill: ({ value }: { value: string }) => h('div', { 'data-fill': '' }, value),
  chip: ({ value }: { value: string }) => h('span', { 'data-w': 70 }, value),
};

beforeEach(() => {
  layOutBox(BOX_PX, 1280);
  layOutCells();
});

afterEach(() => {
  clearLayout();
  vi.restoreAllMocks();
  clearPage();
});

describe('the column widths settle', () => {
  it('in one pass after the first, whatever the cells hold: a long text, a chip, a slot that fills its cell', async () => {
    const t = mountTable({ rows: [ROW], columns: COLUMNS }, { attachTo: document.body, slots: SLOTS });
    await settle();
    expect(widths(t)).not.toBe('');
    expect(await passesToSettle(t)).toBeLessThanOrEqual(1);
  });
});
