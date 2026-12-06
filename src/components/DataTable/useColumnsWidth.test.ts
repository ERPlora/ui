import { IonChip, IonIcon, IonLabel } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref, render, type VNode } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { columnCellNeed, useColumnsWidth } from './useColumnsWidth';

const CHAR_PX = 8;

/** happy-dom lays nothing out: a run of text is 8px a character, on one line or, with `broken`, split over two (as a
 *  narrow column paints a name); an element is as wide as its `data-w`. */
function layOut({ broken = false } = {}): void {
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    const width = this.toString().length * CHAR_PX;
    const boxes = broken && width > 80 ? [{ width: 80 }, { width: width - 80 }] : [{ width }];
    return boxes as unknown as DOMRectList;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.w ?? 0);
  });
}

/** A body cell as the table paints it: 8px of padding on each side and its items 6px apart (happy-dom does not expand
 *  the `gap` shorthand a browser does). */
const cell = (items: (VNode | string)[], column = 'sku') =>
  h('td', { class: 'data-table__cell', 'data-column': column, style: 'padding: 6px 8px' }, [
    h('div', { class: 'data-table__cell-content', style: 'display: flex; column-gap: 6px' }, items),
  ]);
/** The table's text fills its cell, so its box says nothing about the text. */
const text = (value: string) => h('span', { class: 'data-table__text', 'data-w': 900 }, value);
const identity = (title: string, subtitle: string) =>
  h('span', { class: 'data-table__identity', style: 'display: flex; column-gap: 12px', 'data-w': 900 }, [
    h('img', { class: 'data-table__identity-icon', 'data-w': 44 }),
    h('span', { class: 'data-table__identity-text', 'data-w': 900 }, [h('span', title), h('span', subtitle)]),
  ]);
/** A header cell: its label 8px in from each side and, when it sorts, a 13px caret 4px after it. */
const head = (label: string, sortable: boolean) =>
  h('th', { 'data-column': 'sku' }, [
    sortable
      ? h('button', { class: 'data-table__sort', style: 'padding: 0 8px; column-gap: 4px' }, [
        h('span', label),
        h('span', { class: 'data-table__caret', style: 'display: none; font-size: 13px' }),
      ])
      : h('span', { style: 'padding: 0 8px' }, label),
  ]);

function onPage(vnode: VNode, section: 'thead' | 'tbody' = 'tbody'): HTMLElement {
  const page = document.body.appendChild(document.createElement('div'));
  render(h('table', [h(section, [h('tr', [vnode])])]), page);
  return page.querySelector('[data-column]') as HTMLElement;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('columnCellNeed: what a cell needs to show its content on one line', () => {
  beforeEach(() => layOut());

  it('a text: all of it, though the column clips it, and the cell’s padding', () => {
    expect(columnCellNeed(onPage(cell([text('SKU-100045')])))).toBe(10 * CHAR_PX + 2 * 8);
  });

  it('a switch and a text side by side, with the gap between them; the note under them does not count', () => {
    const note = h('span', { class: 'data-table__cell-note', 'data-w': 900 }, 'Needs a plan with more seats');
    expect(columnCellNeed(onPage(cell([h('span', { 'data-w': 40 }), text('On'), note])))).toBe(40 + 6 + 2 * CHAR_PX + 2 * 8);
  });

  it('what a page’s slot paints: an element as wide as it is drawn, or as its text when the column wraps it', () => {
    const pill = h('span', { 'data-w': 70 }, 'Paid');
    const wrapped = h('strong', { 'data-w': 50 }, 'Champán caja');
    expect(columnCellNeed(onPage(cell([pill])))).toBe(70 + 2 * 8);
    expect(columnCellNeed(onPage(cell([wrapped])))).toBe(12 * CHAR_PX + 2 * 8);
    expect(columnCellNeed(onPage(cell(['12,50 €'])))).toBe(7 * CHAR_PX + 2 * 8);
  });

  it('an identity: its picture, the gap and its widest line, never the width the column gives it', () => {
    layOut({ broken: true });
    expect(columnCellNeed(onPage(cell([identity('Tostada con tomate', 'SKU-1')], 'name')))).toBe(44 + 12 + 18 * CHAR_PX + 2 * 8);
  });

  it('a header: its label and padding, and room for the sort caret even while the caret is hidden', () => {
    expect(columnCellNeed(onPage(head('Category', true), 'thead'))).toBe(8 * CHAR_PX + 2 * 8 + 4 + 13);
    expect(columnCellNeed(onPage(head('Category', false), 'thead'))).toBe(8 * CHAR_PX + 2 * 8);
  });

  it('counts only the padding of an empty cell, and nothing for a cell the table has not filled', () => {
    expect(columnCellNeed(onPage(cell([])))).toBe(2 * 8);
    expect(columnCellNeed(onPage(h('td', { 'data-column': 'x' })))).toBe(0);
  });
});

describe('columnCellNeed: what Ionic paints in a page’s slot', () => {
  beforeEach(() => layOut());

  it('never throws on an ion-chip Ionic has not set up yet, and counts its text once it has', async () => {
    const chip = h(IonChip, { color: 'warning' }, () => [h(IonIcon, { 'data-w': 16 }), h(IonLabel, null, () => [h('span', 'Not set up')])]);
    const td = onPage(cell([chip]));
    expect(() => columnCellNeed(td)).not.toThrow();
    await vi.waitFor(() => expect(td.querySelector('ion-label')?.classList).toContain('hydrated'));
    expect(columnCellNeed(td)).toBe(10 * CHAR_PX + 2 * 8);
  });
});

const Host = defineComponent({
  props: { skus: { type: Array as PropType<string[]>, required: true } },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const { measured } = useColumnsWidth(() => box.value);
    return () =>
      h('div', { ref: box, 'data-measured': JSON.stringify(measured.value) }, [
        h('table', [
          h('thead', [h('tr', [head('SKU', false), h('th', { 'data-column': 'price' }, [h('span', 'Price')])])]),
          h(
            'tbody',
            props.skus.flatMap((sku) => [
              h('tr', { class: 'data-table__row' }, [cell([text(sku)]), cell([text('2,00 €')], 'price')]),
              h('tr', [h('td', { colspan: 2 }, 'A child row with a very long text that is not a column')]),
            ]),
          ),
        ]),
      ]);
  },
});

describe('useColumnsWidth: what each column needs, header and rows on screen', () => {
  beforeEach(() => {
    mockResizeObserver();
    layOut();
  });

  it('is the widest cell of each column, its header included, and follows the rows', async () => {
    const wrapper = mount(Host, { props: { skus: ['SKU-1', 'SKU-10'] }, attachTo: document.body });
    await nextTick();
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toEqual({ sku: 6 * CHAR_PX + 16, price: 6 * CHAR_PX + 16 });
    await wrapper.setProps({ skus: [] });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toEqual({ sku: 3 * CHAR_PX + 16, price: 5 * CHAR_PX });
  });
});
