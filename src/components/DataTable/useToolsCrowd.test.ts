import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Ref, ref } from 'vue';

import { mockResizeObserver } from '../../testing/dataTableLayout';
import { useToolsCrowd } from './useToolsCrowd';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/** A toolbar row of a 300px item and the list tools, `width` px wide as the browser lays it out. */
function row(count: Ref<number>, width: number) {
  let crowded!: Ref<boolean>;
  const wrapper = mount(
    defineComponent({
      setup() {
        const bar = ref<HTMLElement | null>(null);
        crowded = useToolsCrowd({ bar: () => bar.value, count: () => count.value });
        return () =>
          h('div', { ref: bar, style: 'column-gap: 8px' }, [h('span', { class: 'own' }), h('span', { class: 'data-table__list-tools' })]);
      },
    }),
    { attachTo: document.body },
  );
  const bar = wrapper.element as HTMLElement;
  const own = bar.querySelector('.own') as HTMLElement;
  Object.defineProperty(bar, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(own, 'offsetWidth', { configurable: true, value: 300 });
  return {
    crowded: () => crowded.value,
    widen: (to: number) => {
      width = to;
    },
  };
}

describe('whether the toolbar has room for each list tool', () => {
  it('folds them when each its own button would wrap the row, and lets them out when the row widens', () => {
    const observers = mockResizeObserver();
    const count = ref(3);
    const bar = row(count, 300 + 8 + 44);
    observers.fire();
    expect(bar.crowded()).toBe(true);
    bar.widen(300 + 8 + 3 * 44 + 2 * 8);
    observers.fire();
    expect(bar.crowded()).toBe(false);
  });

  it('asks again when the tools change, as with one tool there is nothing to fold', async () => {
    const observers = mockResizeObserver();
    const count = ref(3);
    const bar = row(count, 300 + 8 + 44);
    observers.fire();
    expect(bar.crowded()).toBe(true);
    count.value = 1;
    await nextTick();
    expect(bar.crowded()).toBe(false);
  });

  it('keeps the tools as they are while the row has no width yet', () => {
    const observers = mockResizeObserver();
    const bar = row(ref(3), 0);
    observers.fire();
    expect(bar.crowded()).toBe(false);
  });
});
