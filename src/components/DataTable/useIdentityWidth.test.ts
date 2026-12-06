import { IonChip, IonLabel } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref, render } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { identityCellNeed, useIdentityWidth } from './useIdentityWidth';

const CHAR_PX = 8;

/** happy-dom lays nothing out: a run of text is 8px a character, on one line or, with `broken`, split over two (as
 *  a column too narrow for a word paints it) or, with `ellipsis`, cut by «…», which Chromium hands as the run's whole
 *  box and then the part on screen, on the same line; an element is as wide as its `data-w`. */
function layOut({ broken = false, ellipsis = false } = {}): void {
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
    const width = this.toString().length * CHAR_PX;
    if (broken && width > 80) return [{ top: 0, width: 80 }, { top: 20, width: width - 80 }] as unknown as DOMRectList;
    if (ellipsis) return [{ top: 0, width }, { top: 0, width: Math.min(width, 40) }] as unknown as DOMRectList;
    return [{ top: 0, width }] as unknown as DOMRectList;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.w ?? 0);
  });
}

/** The first cell of a row as the table paints it: 4px of padding on each side and, for an identity, its 40px icon
 *  tile 6px before the name and its second line (happy-dom does not expand the `gap` shorthand a browser does). */
function nameCell(title: string, subtitle?: string) {
  const text = subtitle === undefined ? [h('span', { class: 'data-table__text' }, title)] : null;
  const identity = h('span', { class: 'data-table__identity', style: 'display: flex; column-gap: 6px' }, [
    h('span', { class: 'data-table__identity-icon', 'data-w': 40 }),
    h('span', { class: 'data-table__identity-text' }, [h('span', title), h('span', subtitle)]),
  ]);
  return h('th', { class: 'data-table__cell data-table__cell--identity', style: 'padding: 6px 4px' }, [
    h('div', { class: 'data-table__cell-content' }, text ?? [identity]),
  ]);
}

function onPage(vnode: ReturnType<typeof nameCell>): HTMLElement {
  const page = document.body.appendChild(document.createElement('div'));
  render(h('table', [h('tbody', [h('tr', [vnode])])]), page);
  return page.querySelector('th') as HTMLElement;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('identityCellNeed: what the first column needs so that no word of the name breaks', () => {
  it('is its widest word, of the name or its second line, the icon and the gap before them and the cell’s padding', () => {
    layOut();
    expect(identityCellNeed(onPage(nameCell('Automatizaciones', 'Operaciones')))).toBe(16 * CHAR_PX + 40 + 6 + 2 * 4);
  });

  it('a line may break at a space and after a hyphen: the widest piece between them is what must fit', () => {
    layOut();
    expect(identityCellNeed(onPage(nameCell('Coca-Cola 330 ml')))).toBe(5 * CHAR_PX + 2 * 4);
  });

  it('counts a word whole when the column already breaks it over two lines', () => {
    layOut({ broken: true });
    expect(identityCellNeed(onPage(nameCell('Automatizaciones', 'Operaciones')))).toBe(16 * CHAR_PX + 40 + 6 + 2 * 4);
  });

  it('counts a word the column ends in «…» once, though the browser hands its whole box and the part on screen', () => {
    layOut({ ellipsis: true });
    expect(identityCellNeed(onPage(nameCell('Automatizaciones', 'Operaciones')))).toBe(16 * CHAR_PX + 40 + 6 + 2 * 4);
  });

  it('is 0 while the cell paints no text', () => {
    layOut();
    expect(identityCellNeed(onPage(nameCell('')))).toBe(0);
  });

  it('never throws on an ion-chip a page’s slot paints before Ionic sets it up, and reads its words once it has', async () => {
    layOut();
    const chip = h(IonChip, null, () => [h(IonLabel, null, () => [h('span', 'Sin configurar')])]);
    const th = onPage(h('th', { class: 'data-table__cell data-table__cell--identity', style: 'padding: 6px 4px' }, [h('div', [chip])]));
    expect(() => identityCellNeed(th)).not.toThrow();
    await vi.waitFor(() => expect(th.querySelector('ion-label')?.classList).toContain('hydrated'));
    expect(identityCellNeed(th)).toBe(10 * CHAR_PX + 2 * 4);
  });
});

const Host = defineComponent({
  props: { names: { type: Array as PropType<string[]>, required: true } },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const { measured } = useIdentityWidth(() => box.value);
    return () =>
      h('div', { ref: box, 'data-measured': measured.value }, [
        h('table', [
          h(
            'tbody',
            props.names.map((name) => h('tr', { class: 'data-table__row' }, [nameCell(name), h('td', { class: 'data-table__cell' }, 'Supercalifragilistic')])),
          ),
        ]),
      ]);
  },
});

describe('useIdentityWidth: the first column’s widest need among the rows on screen', () => {
  beforeEach(() => {
    mockResizeObserver();
    layOut();
  });

  it('is the row whose name has the widest word, the other columns aside, and follows the rows', async () => {
    const wrapper = mount(Host, { props: { names: ['Té verde', 'Croissant'] }, attachTo: document.body });
    await nextTick();
    expect(Number(wrapper.attributes('data-measured'))).toBe(9 * CHAR_PX + 2 * 4);
    await wrapper.setProps({ names: ['Té verde', 'Electrodomésticos'] });
    await nextTick();
    await new Promise((r) => setTimeout(r, 0));
    expect(Number(wrapper.attributes('data-measured'))).toBe(17 * CHAR_PX + 2 * 4);
  });
});
