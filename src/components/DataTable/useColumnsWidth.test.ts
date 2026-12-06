import { IonChip, IonIcon, IonLabel } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref, render, type VNode } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { columnCellNeed, useColumnsWidth } from './useColumnsWidth';

/** happy-dom lays nothing out: an element is as wide as its `data-w` and, while the box carries `data-measuring` (the
 *  layout that shows every content whole), as its `data-whole`. */
function layOut(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const el = this as HTMLElement;
    const width = Number((el.closest('[data-measuring]') ? el.dataset.whole : undefined) ?? el.dataset.w ?? 0);
    return { width } as DOMRect;
  });
}

/** A body cell as the table paints it: 8px of padding on each side, its content cut to `w` and `whole` once whole. */
const cell = (w: number, whole: number, items: (VNode | string)[] = [], column = 'sku') =>
  h('td', { class: 'data-table__cell', 'data-column': column, style: 'padding: 6px 8px' }, [
    h('div', { class: 'data-table__cell-content', 'data-w': w, 'data-whole': whole }, items),
  ]);
/** A header cell: its label, which carries its own padding and the sort caret. */
const head = (w: number, whole: number) =>
  h('th', { 'data-column': 'sku', style: 'padding: 2px 0' }, [h('button', { class: 'data-table__sort', 'data-w': w, 'data-whole': whole }, 'SKU')]);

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

const Host = defineComponent({
  props: { skus: { type: Array as PropType<number[]>, required: true } },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const { measured } = useColumnsWidth(() => box.value);
    return () =>
      h('div', { ref: box, 'data-measured': JSON.stringify(measured.value) }, [
        h('table', [
          h('thead', [h('tr', [head(40, 50), h('th', { 'data-column': 'price' }, [h('span', { 'data-w': 30, 'data-whole': 45 }, 'Price')])])]),
          h(
            'tbody',
            props.skus.flatMap((whole) => [
              h('tr', { class: 'data-table__row' }, [cell(60, whole), cell(60, 64, [], 'price')]),
              h('tr', [h('td', { colspan: 2 }, [h('div', { 'data-w': 900, 'data-whole': 900 })])]),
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

  it('is the widest cell of each column laid out whole, its header included, and follows the rows', async () => {
    const wrapper = mount(Host, { props: { skus: [70, 110] }, attachTo: document.body });
    await nextTick();
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toEqual({ sku: 110 + 16, price: 64 + 16 });
    await wrapper.setProps({ skus: [] });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toEqual({ sku: 50, price: 45 });
  });

  it('lays the box out whole only while it measures: the page never paints it so', async () => {
    const wrapper = mount(Host, { props: { skus: [70] }, attachTo: document.body });
    await nextTick();
    expect(JSON.parse(wrapper.attributes('data-measured') ?? '{}')).toMatchObject({ sku: 70 + 16 });
    expect(wrapper.element.hasAttribute('data-measuring')).toBe(false);
  });
});
