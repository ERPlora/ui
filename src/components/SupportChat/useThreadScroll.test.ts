// happy-dom lays nothing out: the box's heights are the test's, and a change of size is told as the browser tells it.
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { useThreadScroll } from './useThreadScroll';

enableAutoUnmount(afterEach);

let resized: (() => void)[] = [];
let observed: Element[] = [];
let disconnected = 0;

beforeEach(() => {
  resized = [];
  observed = [];
  disconnected = 0;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized.push(callback);
      }
      observe(element: Element) {
        observed.push(element);
      }
      disconnect() {
        disconnected += 1;
      }
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

const VIEW = 300;

/** A thread of `ids`, each message 100 px tall, in a box of 300 px. */
async function thread(initial: string[]) {
  const ids = ref(initial);
  const shown = ref(true);
  let stick: () => void = () => undefined;
  const wrapper = mount(
    defineComponent({
      setup() {
        const box = ref<HTMLElement | null>(null);
        const content = ref<HTMLElement | null>(null);
        ({ stick } = useThreadScroll(box, content, () => ids.value));
        return () =>
          shown.value ? h('div', { ref: box, class: 'box' }, [h('div', { ref: content }, ids.value.map((id) => h('p', { key: id }, id)))]) : null;
      },
    }),
    { attachTo: document.body },
  );
  const element = () => wrapper.get('.box').element as HTMLElement;
  const measure = () => {
    Object.defineProperty(element(), 'scrollHeight', { get: () => element().querySelectorAll('p').length * 100, configurable: true });
    Object.defineProperty(element(), 'clientHeight', { value: VIEW, configurable: true });
  };
  measure();
  const grow = () => resized.at(-1)?.();
  const scrollTo = (top: number) => {
    element().scrollTop = top;
    element().dispatchEvent(new Event('scroll'));
  };
  grow();
  return { wrapper, ids, shown, element, grow, scrollTo, measure, stick: () => stick() };
}

const numbers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

describe('useThreadScroll', () => {
  it('opens at the last message, and stays there while a picture grows', async () => {
    const t = await thread(numbers(1, 10));
    expect(t.element().scrollTop).toBe(1000);
    t.ids.value = numbers(1, 12);
    await nextTick();
    t.grow();
    expect(t.element().scrollTop).toBe(1200);
    expect(observed).toHaveLength(2);
  });

  // The browser tells a scroll a frame later: by then a picture may have grown under it, and nobody went up to read.
  it('its own scroll, told once a picture has grown, does not stop it', async () => {
    const t = await thread(numbers(1, 10));
    t.scrollTo(700);
    t.ids.value = numbers(1, 15);
    await nextTick();
    t.element().dispatchEvent(new Event('scroll'));
    t.grow();
    expect(t.element().scrollTop).toBe(1500);
  });

  it('a person reading further up is not moved by a new message', async () => {
    const t = await thread(numbers(1, 10));
    t.scrollTo(200);
    t.ids.value = numbers(1, 11);
    await nextTick();
    t.grow();
    expect(t.element().scrollTop).toBe(200);
  });

  it('earlier messages arrive above without moving what is being read', async () => {
    const t = await thread(numbers(11, 20));
    t.scrollTo(50);
    t.ids.value = numbers(1, 20);
    await nextTick();
    await nextTick();
    t.grow();
    expect(t.element().scrollTop).toBe(1050);
  });

  it('back at the end, it follows again', async () => {
    const t = await thread(numbers(1, 10));
    t.scrollTo(200);
    t.scrollTo(690);
    t.ids.value = numbers(1, 11);
    await nextTick();
    t.grow();
    expect(t.element().scrollTop).toBe(1100);
  });

  it('what the person sends is shown, wherever they were reading', async () => {
    const t = await thread(numbers(1, 10));
    t.scrollTo(200);
    t.stick();
    t.ids.value = numbers(1, 11);
    await nextTick();
    t.grow();
    expect(t.element().scrollTop).toBe(1100);
  });

  it('follows the thread that appears later, and lets go of the one that leaves', async () => {
    const t = await thread(numbers(1, 10));
    t.shown.value = false;
    await nextTick();
    expect(disconnected).toBe(1);
    t.shown.value = true;
    await nextTick();
    t.measure();
    t.grow();
    expect(t.element().scrollTop).toBe(1000);
    t.wrapper.unmount();
    expect(disconnected).toBe(2);
  });
});
