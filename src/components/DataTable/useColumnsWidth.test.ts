import { IonChip, IonIcon, IonLabel } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref, render, type VNode } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { columnCellNeed, useColumnsWidth, wordCellNeed } from './useColumnsWidth';

/** happy-dom lays nothing out: an element is as wide as its `data-w` and, while the box carries `data-measuring` (the
 *  layout that shows every content whole), as its `data-whole`; it starts `data-left` px from the cell's content. */
function layOut(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const el = this as HTMLElement;
    const width = Number((el.closest('[data-measuring]') ? el.dataset.whole : undefined) ?? el.dataset.w ?? 0);
    return { width, left: Number(el.dataset.left ?? 0) } as DOMRect;
  });
}

const CHAR_PX = 8;

/** happy-dom lays nothing out: a run of text is 8px a character, on one line or, with `broken`, split over two (as a
 *  column too narrow for a word paints it) or, with `ellipsis`, cut by «…», which Chromium hands as the run's whole box
 *  and then the part on screen, on the same line. */
function layOutText({ broken = false, ellipsis = false } = {}): void {
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    const width = this.toString().length * CHAR_PX;
    if (broken && width > 80) return [{ top: 0, width: 80 }, { top: 20, width: width - 80 }] as unknown as DOMRectList;
    if (ellipsis) return [{ top: 0, width }, { top: 0, width: Math.min(width, 40) }] as unknown as DOMRectList;
    return [{ top: 0, width }] as unknown as DOMRectList;
  });
}

/** A status pill as a page's slot paints it, laid out whole: 7px of padding on each side and, before its label, the
 *  dot and the gap after it (12px). Its label is a flex item, so a box of its own, 19px from the pill's left edge. */
const pill = (label: string, labelStyle = '') =>
  h('span', { class: 'status-pill', style: 'display: inline-flex; padding: 0 7px', 'data-whole': 2 * 7 + 12 + label.length * CHAR_PX }, [
    h('span', { class: 'status-pill__label', style: `display: block; ${labelStyle}`, 'data-whole': label.length * CHAR_PX, 'data-left': 19 }, label),
  ]);

/** The first cell of a row, laid out whole: 4px of padding on each side and its content; for an identity, its 40px icon
 *  tile and the 6px gap before the name and its second line, each as wide as its text. */
function nameCell(title: string, subtitle?: string) {
  const line = (text: string | undefined, left: number) => h('span', { style: 'display: block', 'data-whole': (text ?? '').length * CHAR_PX, 'data-left': left }, text);
  const textPx = Math.max(title.length, subtitle?.length ?? 0) * CHAR_PX;
  const content =
    subtitle === undefined
      ? [line(title, 0)]
      : [h('span', { class: 'data-table__identity', style: 'display: flex' }, [h('span', { style: 'display: block', 'data-whole': 40 }), h('span', { style: 'display: grid', 'data-left': 46 }, [line(title, 46), line(subtitle, 46)])])];
  return h('th', { 'data-column': 'name', style: 'padding: 6px 4px' }, [
    h('div', { class: 'data-table__cell-content', 'data-whole': (subtitle === undefined ? 0 : 46) + textPx }, content),
  ]);
}

/** A body cell as the table paints it: 8px of padding on each side, its content cut to `w` and `whole` once whole. */
const cell = (w: number, whole: number, items: (VNode | string)[] = [], column = 'sku') =>
  h('td', { class: 'data-table__cell', 'data-column': column, style: 'padding: 6px 8px' }, [
    h('div', { class: 'data-table__cell-content', 'data-w': w, 'data-whole': whole }, items),
  ]);
/** A body cell the row marks as one whose text is never cut (a figure, a day with its time): 8px of padding on each side. */
const figureCell = (items: VNode[]) =>
  h('td', { class: 'data-table__cell data-table__cell--whole', 'data-column': 'total', style: 'padding: 6px 8px' }, [
    h('div', { class: 'data-table__cell-content' }, items),
  ]);
/** A header cell: its label, which carries its own padding and the sort caret. */
const head = (w: number, whole: number) =>
  h('th', { 'data-column': 'sku', style: 'padding: 2px 0' }, [h('button', { class: 'data-table__sort', 'data-w': w, 'data-whole': whole }, 'SKU')]);

const CARET_PX = 13;
const CARET_GAP_PX = 4;
/** A sortable header laid out whole: 8px of padding on each side of its button, its label and the sort caret beside it
 *  with its gap; after the label or, in a column aligned to the right, before it. */
function sortHead(label: string, { right = false } = {}) {
  const labelPx = label.length * CHAR_PX;
  const caretLeft = right ? 8 : 8 + labelPx + CARET_GAP_PX;
  const labelLeft = right ? 8 + CARET_PX + CARET_GAP_PX : 8;
  const caret = h('span', { class: 'data-table__caret', style: 'display: inline-flex', 'data-whole': CARET_PX, 'data-left': caretLeft });
  const text = h('span', { class: 'data-table__label', style: 'display: block', 'data-whole': labelPx, 'data-left': labelLeft }, label);
  return h('th', { 'data-column': 'valid_from', style: 'padding: 2px 0' }, [
    h('button', { class: 'data-table__sort', style: 'display: flex; padding: 0 8px', 'data-whole': 2 * 8 + labelPx + CARET_GAP_PX + CARET_PX }, right ? [caret, text] : [text, caret]),
  ]);
}
/** A header that does not sort: its label, with 8px of padding on each side. */
const plainHead = (label: string) =>
  h('th', { 'data-column': 'region', style: 'padding: 2px 0' }, [
    h('span', { class: 'data-table__label', style: 'display: flex; padding: 0 8px', 'data-whole': 2 * 8 + label.length * CHAR_PX }, label),
  ]);

function onPage(vnode: VNode, section: 'thead' | 'tbody' = 'tbody', measuring = true): HTMLElement {
  const page = document.body.appendChild(document.createElement('div'));
  if (measuring) page.setAttribute('data-measuring', '');
  render(h('table', [h(section, [h('tr', [vnode])])]), page);
  return page.querySelector('[data-column]') as HTMLElement;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('columnCellNeed: what a cell needs to show its content whole', () => {
  beforeEach(() => layOut());

  it('a body cell: its content laid out whole, never the width the column gives it, and the cell’s padding', () => {
    expect(columnCellNeed(onPage(cell(60, 180)))).toBe(180 + 2 * 8);
  });

  it('a header: its label laid out whole, with its padding and the room for the sort caret it holds', () => {
    expect(columnCellNeed(onPage(head(40, 63), 'thead'))).toBe(63);
  });

  it('in CSS px when the interface is zoomed, rounded up so the content is never cut by a fraction', () => {
    const td = onPage(cell(60, 150.4));
    Object.defineProperty(td.firstElementChild, 'currentCSSZoom', { value: 1.25 });
    expect(columnCellNeed(td)).toBe(Math.ceil(150.4 / 1.25 + 2 * 8));
  });

  it('counts only the padding of an empty cell, and nothing for a cell the table has not filled', () => {
    expect(columnCellNeed(onPage(cell(0, 0)))).toBe(2 * 8);
    expect(columnCellNeed(onPage(h('td', { 'data-column': 'x' })))).toBe(0);
  });

  it('never throws on an ion-chip a page’s slot paints before Ionic sets it up, nor once it has', async () => {
    const chip = h(IonChip, { color: 'warning' }, () => [h(IonIcon), h(IonLabel, null, () => [h('span', 'Not set up')])]);
    const td = onPage(cell(60, 120, [chip]));
    expect(columnCellNeed(td)).toBe(120 + 2 * 8);
    await vi.waitFor(() => expect(td.querySelector('ion-label')?.classList).toContain('hydrated'));
    expect(columnCellNeed(td)).toBe(120 + 2 * 8);
  });
});

describe('wordCellNeed: what a cell needs so that no word of its text breaks', () => {
  beforeEach(() => layOut());

  it('a status pill: its widest word, the padding and the dot beside it on its line, and the cell’s padding', () => {
    layOutText();
    const label = 'Payment due';
    expect(wordCellNeed(onPage(cell(60, 26 + label.length * CHAR_PX, [pill(label)], 'status')))).toBe(7 * CHAR_PX + 26 + 2 * 8);
  });

  it('the name: its widest word, of the name or its second line, the icon and the gap before them and the cell’s padding', () => {
    layOutText();
    expect(wordCellNeed(onPage(nameCell('Automatizaciones', 'Operaciones')))).toBe(16 * CHAR_PX + 40 + 6 + 2 * 4);
  });

  it('a header: the widest word of its label with the sort caret beside it, before or after, and its padding', () => {
    layOutText();
    const need = 'Vigente'.length * CHAR_PX + 2 * 8 + CARET_GAP_PX + CARET_PX;
    expect(wordCellNeed(onPage(sortHead('Vigente desde'), 'thead'))).toBe(need);
    expect(wordCellNeed(onPage(sortHead('Vigente desde', { right: true }), 'thead'))).toBe(need);
    expect(wordCellNeed(onPage(plainHead('Vigente desde'), 'thead'))).toBe('Vigente'.length * CHAR_PX + 2 * 8);
  });

  it('a line may break at a space and after a hyphen: the widest piece between them is what must fit', () => {
    layOutText();
    expect(wordCellNeed(onPage(nameCell('Coca-Cola 330 ml')))).toBe(5 * CHAR_PX + 2 * 4);
  });

  it('the number of a document is one word, hyphens included, wherever it stands in its text', () => {
    layOutText();
    const code = (text: string) => h('span', { class: 'ep-text-whole', style: 'display: inline' }, text);
    const text = (items: (VNode | string)[]) => h('span', { class: 'data-table__text', style: 'display: block; white-space: normal' }, items);
    for (const items of [[code('TICKET-2026-000004')], ['Factura ', code('TICKET-2026-000004'), ' de Ana']]) {
      expect(wordCellNeed(onPage(cell(60, 300, [text(items)])))).toBe('TICKET-2026-000004'.length * CHAR_PX + 2 * 8);
    }
    expect(wordCellNeed(onPage(cell(60, 300, [text([code('TICKET-2026-000004')])])), { breakCodes: true }), 'where it may break').toBe('TICKET-'.length * CHAR_PX + 2 * 8);
    layOutText({ broken: true });
    expect(wordCellNeed(onPage(cell(60, 300, [text([code('TICKET-2026-000004')])]))), 'painted over two lines').toBe('TICKET-2026-000004'.length * CHAR_PX + 2 * 8);
  });

  it('counts a word whole when the browser hands it over two lines, and once when cut by «…»', () => {
    layOutText({ broken: true });
    expect(wordCellNeed(onPage(nameCell('Automatizaciones', 'Operaciones')))).toBe(16 * CHAR_PX + 40 + 6 + 2 * 4);
    vi.restoreAllMocks();
    layOut();
    layOutText({ ellipsis: true });
    expect(wordCellNeed(onPage(nameCell('Automatizaciones', 'Operaciones')))).toBe(16 * CHAR_PX + 40 + 6 + 2 * 4);
  });

  it('counts no text that never wraps: a line cut by «…» breaks no word', () => {
    layOutText();
    expect(wordCellNeed(onPage(cell(60, 88, [pill('Payment due', 'white-space: nowrap')], 'status')))).toBe(0);
    expect(wordCellNeed(onPage(cell(60, 88, [h('span', { style: 'display: block; white-space: nowrap' }, 'Supercalifragilistic')])))).toBe(0);
  });

  it('a text the row keeps whole, a figure or a day with its time, counts whole: it never wraps, and cut, by «…» or not, it is wrong', () => {
    layOutText();
    const amount = '12.345,99 €';
    const need = amount.length * CHAR_PX + 2 * 8;
    expect(wordCellNeed(onPage(figureCell([h('span', { class: 'data-table__text', style: 'display: block; white-space: nowrap' }, amount)])))).toBe(need);
    // A page's slot paints it in a span of its own, on one line.
    expect(wordCellNeed(onPage(figureCell([h('strong', { style: 'white-space: nowrap' }, amount)])))).toBe(need);
    const booked = 'Nov 27, 2026 · 6:39 AM';
    const bookedNeed = booked.length * CHAR_PX + 2 * 8;
    expect(wordCellNeed(onPage(figureCell([h('span', { class: 'data-table__text', style: 'display: block; white-space: nowrap' }, booked)])))).toBe(bookedNeed);
    // What counts is the row's mark, not the cell's alignment.
    const unmarked = h('td', { class: 'data-table__cell data-table__cell--right', 'data-column': 'total', style: 'padding: 6px 8px' }, [
      h('div', { class: 'data-table__cell-content' }, [h('span', { style: 'display: block; white-space: nowrap' }, amount)]),
    ]);
    expect(wordCellNeed(onPage(unmarked))).toBe(0);
    // Its header keeps the rule of any header: the widest word of a label that wraps.
    const header = h('th', { class: 'data-table__cell data-table__cell--right', 'data-column': 'total', style: 'padding: 2px 0' }, [
      h('span', { class: 'data-table__label', style: 'display: flex; padding: 0 8px' }, 'Importe retenido'),
    ]);
    expect(wordCellNeed(onPage(header, 'thead'))).toBe('retenido'.length * CHAR_PX + 2 * 8);
  });

  it('the second line of an amount does not count: it is what gives way first in a column short of room', () => {
    layOutText();
    const amount = h('span', { class: 'data-table__text', style: 'display: block; white-space: nowrap' }, [
      h('span', { class: 'data-table__figure' }, '25,50 €'),
      h('span', { class: 'data-table__secondary', style: 'display: block' }, 'Devuelto 5,50 €'),
    ]);
    expect(wordCellNeed(onPage(figureCell([amount])))).toBe('25,50 €'.length * CHAR_PX + 2 * 8);
  });

  it('in CSS px when the interface is zoomed, rounded up', () => {
    layOutText();
    const label = 'Payment due';
    const td = onPage(cell(60, 26 + label.length * CHAR_PX, [pill(label)], 'status'));
    // A zoomed interface paints every element of the page with it.
    for (const el of td.querySelectorAll('*')) Object.defineProperty(el, 'currentCSSZoom', { value: 1.25 });
    // The word and where the label starts are measured on screen; the padding after it is the page's own CSS px.
    expect(wordCellNeed(td)).toBe(Math.ceil((7 * CHAR_PX + 19) / 1.25 + 7 + 2 * 8));
  });

  it('is 0 for a cell with no text, and for one the table has not filled', () => {
    layOutText();
    expect(wordCellNeed(onPage(nameCell('')))).toBe(0);
    expect(wordCellNeed(onPage(h('td', { 'data-column': 'x' })))).toBe(0);
  });

  it('never throws on an ion-chip a page’s slot paints before Ionic sets it up, and reads its words once it has', async () => {
    layOutText();
    const chip = h(IonChip, null, () => [h(IonLabel, null, () => [h('span', 'Sin configurar')])]);
    const td = onPage(cell(60, 120, [chip]));
    // Ionic's own stylesheet is not on the page: the chip adds nothing beside the text.
    expect(() => wordCellNeed(td)).not.toThrow();
    await vi.waitFor(() => expect(td.querySelector('ion-label')?.classList).toContain('hydrated'));
    expect(wordCellNeed(td)).toBe(10 * CHAR_PX + 2 * 8);
  });
});

/** A table of SKUs and prices with its header, and rows that name a record and paint its status (`status: false`
 *  sends the status under the row). */
const Host = defineComponent({
  props: {
    skus: { type: Array as PropType<number[]>, default: () => [] },
    labels: { type: Array as PropType<string[]>, default: () => [] },
    status: { type: Boolean, default: true },
  },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const { measured, words, cells } = useColumnsWidth(() => box.value);
    const statusCell = (label: string) => cell(60, 26 + label.length * CHAR_PX, [pill(label)], 'status');
    return () =>
      h('div', { ref: box, 'data-measured': JSON.stringify(measured.value), 'data-cells': JSON.stringify(cells.value), 'data-words': JSON.stringify(words.value) }, [
        h('table', [
          h('thead', [h('tr', [head(40, 50), h('th', { 'data-column': 'price' }, [h('span', { 'data-w': 30, 'data-whole': 45 }, 'Price')])])]),
          h('tbody', [
            ...props.skus.flatMap((whole) => [
              h('tr', { class: 'data-table__row' }, [cell(60, whole), cell(60, 64, [], 'price')]),
              h('tr', [h('td', { colspan: 2 }, [h('div', { 'data-w': 900, 'data-whole': 900 })])]),
            ]),
            ...props.labels.map((label) => h('tr', { class: 'data-table__row' }, [nameCell('Automatizaciones', 'Operaciones'), ...(props.status ? [statusCell(label)] : [])])),
          ]),
        ]),
      ]);
  },
});

describe('useColumnsWidth: what each column needs, header and rows on screen', () => {
  beforeEach(() => {
    mockResizeObserver();
    layOut();
  });

  it('is the widest cell of each column laid out whole, its header included, and follows the rows', async () => {
    const wrapper = mount(Host, { props: { skus: [70, 110] }, attachTo: document.body });
    await nextTick();
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toEqual({ sku: 110 + 16, price: 64 + 16 });
    await wrapper.setProps({ skus: [] });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toEqual({ sku: 50, price: 45 });
  });

  it('tells the cells apart from the header, which may ask for more than any of them', async () => {
    const wrapper = mount(Host, { props: { skus: [20] }, attachTo: document.body });
    await nextTick();
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toMatchObject({ sku: 50 });
    expect(JSON.parse(wrapper.attributes('data-cells') ?? '{}')).toEqual({ sku: 20 + 16, price: 64 + 16 });
  });

  it('lays the box out whole only while it measures: the page never paints it so', async () => {
    const wrapper = mount(Host, { props: { skus: [70] }, attachTo: document.body });
    await nextTick();
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toMatchObject({ sku: 70 + 16 });
    expect(wrapper.element.hasAttribute('data-measuring')).toBe(false);
  });
});

describe('useColumnsWidth: what each column needs so that no word breaks', () => {
  beforeEach(() => {
    mockResizeObserver();
    layOut();
    layOutText();
  });

  const wordsOf = (wrapper: ReturnType<typeof mount>) => JSON.parse(wrapper.attributes('data-words') ?? '{}');
  async function settled(): Promise<void> {
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
  }

  it('is the widest of each column’s cells, read in the same pass that lays them out whole', async () => {
    const wrapper = mount(Host, { props: { labels: ['Paid', 'Payment due'] }, attachTo: document.body });
    await settled();
    expect(wordsOf(wrapper)).toMatchObject({ name: 16 * CHAR_PX + 46 + 2 * 4, status: 7 * CHAR_PX + 26 + 2 * 8 });
  });

  it('keeps the last one of a column whose cells have left the table, so it does not come back only to leave again', async () => {
    const wrapper = mount(Host, { props: { labels: ['Payment due'] }, attachTo: document.body });
    await settled();
    await wrapper.setProps({ status: false });
    await settled();
    expect(wordsOf(wrapper)).toMatchObject({ status: 7 * CHAR_PX + 26 + 2 * 8 });
    await wrapper.setProps({ status: true, labels: ['Paid'] });
    await settled();
    expect(wordsOf(wrapper)).toMatchObject({ status: 4 * CHAR_PX + 26 + 2 * 8 });
  });
});
