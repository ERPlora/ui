import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { actionsCellNeed, useActionsWidth } from './useActionsWidth';

/** happy-dom lays nothing out: a control is as wide as its `data-w`. */
function layOutControls(): void {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.w ?? 0);
  });
}

/** A row actions cell as the table paints it: 8px of padding on each side and 4px between its controls (happy-dom
 *  does not expand the `gap` shorthand a browser does). */
function actionsCell(widths: readonly number[]) {
  return h('td', { class: 'data-table__cell data-table__cell--actions', style: 'padding: 12px 8px' }, [
    h('div', { class: 'data-table__actions', style: 'display: flex; column-gap: 4px' }, widths.map((w) => h('button', { 'data-w': w }))),
  ]);
}

const Host = defineComponent({
  props: { rows: { type: Array as PropType<number[][]>, required: true } },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const measured = ref(0);
    measureAgain = useActionsWidth(() => box.value, (px) => {
      measured.value = px;
      measurements.push(px);
    });
    return () =>
      h('div', { ref: box, 'data-measured': measured.value }, [
        h('table', [h('tbody', props.rows.map((widths) => h('tr', { class: 'data-table__row' }, [h('td', 'Ana'), actionsCell(widths)])))]),
      ]);
  },
});

/** Every width handed over, in order. */
let measurements: number[] = [];
let measureAgain = (): void => {};
const measuredOf = (wrapper: ReturnType<typeof mount>) => Number(wrapper.attributes('data-measured'));

async function settled(): Promise<void> {
  await nextTick();
  await new Promise((r) => setTimeout(r, 0));
}

describe('useActionsWidth: the room the row actions really take', () => {
  let observers: { fire: () => void };
  beforeEach(() => {
    observers = mockResizeObserver();
    layOutControls();
    measurements = [];
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('is the widest row’s controls side by side, the gaps between them and the cell’s padding', async () => {
    // «View the invoice» is far wider than the room an estimate keeps for a labelled button.
    const wrapper = mount(Host, { props: { rows: [[44, 44], [163, 44]] }, attachTo: document.body });
    await settled();
    expect(measuredOf(wrapper)).toBe(163 + 4 + 44 + 2 * 8);
    wrapper.unmount();
  });

  it('is 0 while there is nothing laid out: no rows, or controls the browser has not sized yet', async () => {
    const empty = mount(Host, { props: { rows: [] }, attachTo: document.body });
    const unsized = mount(Host, { props: { rows: [[0, 0]] }, attachTo: document.body });
    await settled();
    expect(measuredOf(empty)).toBe(0);
    expect(measuredOf(unsized)).toBe(0);
    empty.unmount();
    unsized.unmount();
  });

  it('measures again when rows come and go, and when a control changes size (Ionic hydrating it, a font, a language)', async () => {
    const wrapper = mount(Host, { props: { rows: [[44]] }, attachTo: document.body });
    await settled();
    expect(measuredOf(wrapper)).toBe(44 + 16);
    await wrapper.setProps({ rows: [[44], [100, 44]] });
    await settled();
    expect(measuredOf(wrapper)).toBe(100 + 4 + 44 + 16);
    (wrapper.element.querySelector('tr:last-child button') as HTMLElement).dataset.w = '120';
    observers.fire();
    await settled();
    expect(measuredOf(wrapper)).toBe(120 + 4 + 44 + 16);
    await wrapper.setProps({ rows: [[44]] });
    await settled();
    expect(measuredOf(wrapper)).toBe(44 + 16);
    wrapper.unmount();
  });

  it('hands over every measurement, also one equal to the last: the cells may hold other controls of the same width', async () => {
    const wrapper = mount(Host, { props: { rows: [[44]] }, attachTo: document.body });
    await settled();
    const before = measurements.length;
    observers.fire();
    await settled();
    expect(measurements.slice(before)).toEqual([44 + 16]);
    wrapper.unmount();
  });

  it('measures again when asked, with nothing changed in the box: folding a pinned button paints the same cells', async () => {
    const wrapper = mount(Host, { props: { rows: [[163]] }, attachTo: document.body });
    await settled();
    const before = measurements.length;
    measureAgain();
    expect(measurements.slice(before)).toEqual([163 + 16]);
    wrapper.unmount();
  });
});

describe('actionsCellNeed: what one actions cell needs', () => {
  beforeEach(layOutControls);
  afterEach(() => vi.restoreAllMocks());

  it('counts each control’s own side margins and skips a control of no width', () => {
    const cell = document.createElement('td');
    cell.style.padding = '0 8px';
    cell.innerHTML = '<div style="display: flex; column-gap: 4px"><button data-w="44" style="margin: 0 2px"></button><span data-w="0"></span><button data-w="44"></button></div>';
    document.body.append(cell);
    expect(actionsCellNeed(cell)).toBe(44 + 2 * 2 + 4 + 44 + 16);
    cell.remove();
  });

  it('is 0 for a cell with nothing in it', () => {
    expect(actionsCellNeed(document.createElement('td'))).toBe(0);
  });
});
