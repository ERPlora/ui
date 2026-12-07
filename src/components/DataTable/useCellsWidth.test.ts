import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type PropType, ref } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { textNodes, watchCells } from './useCellsWidth';

/** A cell needs 10px for each character of its text, plus what its `data-extra` says. */
const needOf = (cell: HTMLElement): number => (cell.textContent ?? '').length * 10 + Number(cell.dataset.extra ?? 0);

const Host = defineComponent({
  props: { names: { type: Array as PropType<string[]>, required: true } },
  setup(props) {
    const box = ref<HTMLElement | null>(null);
    const measured = ref(0);
    watchCells(() => box.value, { selector: 'td.name', parts: (cell) => [cell] }, (cells) => (measured.value = Math.max(0, ...cells.map(needOf))));
    return () =>
      h('div', { ref: box, 'data-measured': measured.value }, [
        h('table', [h('tbody', props.names.map((name) => h('tr', [h('td', { class: 'name' }, [name, h('span')]), h('td', 'other text that is not measured')])))]),
      ]);
  },
});

const measuredOf = (wrapper: ReturnType<typeof mount>) => Number(wrapper.attributes('data-measured'));

async function settled(): Promise<void> {
  await nextTick();
  await new Promise((r) => setTimeout(r, 0));
}

describe('watchCells: a kind of cell, measured as it is painted', () => {
  let observers: { fire: () => void };
  beforeEach(() => {
    observers = mockResizeObserver();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('hands over the cells it is told to measure, and none without rows', async () => {
    const wrapper = mount(Host, { props: { names: ['Ana', 'Beatriz'] }, attachTo: document.body });
    const empty = mount(Host, { props: { names: [] }, attachTo: document.body });
    await settled();
    expect(measuredOf(wrapper)).toBe(70);
    expect(measuredOf(empty)).toBe(0);
  });

  it('measures again when rows come and go, and when a cell’s text changes in place, as a live update does', async () => {
    const wrapper = mount(Host, { props: { names: ['Ana'] }, attachTo: document.body });
    await settled();
    await wrapper.setProps({ names: ['Ana', 'Beatriz'] });
    await settled();
    expect(measuredOf(wrapper)).toBe(70);
    await wrapper.setProps({ names: ['Ana', 'Automatizaciones'] });
    await settled();
    expect(measuredOf(wrapper)).toBe(160);
  });

  it('measures again when a part of a cell changes size (a font arriving, another language)', async () => {
    const wrapper = mount(Host, { props: { names: ['Ana'] }, attachTo: document.body });
    await settled();
    (wrapper.element.querySelector('td.name') as HTMLElement).dataset.extra = '5';
    observers.fire();
    await settled();
    expect(measuredOf(wrapper)).toBe(35);
  });

  it('measures again when a font arrives, which widens a one-line text without resizing any box', async () => {
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
    try {
      const wrapper = mount(Host, { props: { names: ['Ana'] }, attachTo: document.body });
      await settled();
      (wrapper.element.querySelector('td.name') as HTMLElement).dataset.extra = '5';
      fonts.dispatchEvent(new Event('loadingdone'));
      await settled();
      expect(measuredOf(wrapper)).toBe(35);
      const stop = vi.spyOn(fonts, 'removeEventListener');
      wrapper.unmount();
      expect(stop).toHaveBeenCalledWith('loadingdone', expect.any(Function));
    } finally {
      Reflect.deleteProperty(document, 'fonts');
    }
  });
});

describe('textNodes: the text under a node', () => {
  it('is every text node under it, however deep, in document order, and a text node alone is itself', () => {
    const root = document.createElement('div');
    root.innerHTML = '<span>Paid</span> on <b>12 <i>May</i></b><!-- not text -->';
    expect(textNodes(root).map((node) => node.data)).toEqual(['Paid', ' on ', '12 ', 'May']);
    const alone = document.createTextNode('SKU-1');
    expect(textNodes(alone)).toEqual([alone]);
  });
});
