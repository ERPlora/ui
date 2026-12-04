import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, type Ref, Teleport } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { barOfWidth } from './__tests__/bar-width';
import { useNarrowPage } from './narrow-page';

// A screen is narrow when the page it is on is 767 px wide or less: a phone, or a tablet beside the docked assistant,
// which leaves an 820 px window about 460 px. The window does not decide.

let narrow: Ref<boolean>;
/** A piece of a screen, inside its `.ion-page`. */
const Piece = defineComponent({
  setup() {
    narrow = useNarrowPage();
    return () => h('span', { 'data-testid': 'piece' });
  },
});

async function mountOnPage(width: number) {
  const width_ = barOfWidth(width);
  const wrapper = mount(defineComponent(() => () => h('div', { class: 'ion-page', 'data-testid': 'page' }, [h(Piece)])), {
    attachTo: document.body,
  });
  await flushPromises();
  return { wrapper, width: width_ };
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('useNarrowPage: whether the screen on view is as narrow as a phone, by the width of its page', () => {
  it('a page 460 px wide is narrow, though the window is a tablet’s', async () => {
    await mountOnPage(460);
    expect(narrow.value).toBe(true);
  });

  it('767 px is narrow and 768 px is not, and it follows the page as it changes', async () => {
    const { width } = await mountOnPage(1280);
    expect(narrow.value).toBe(false);
    width.resize(767);
    expect(narrow.value).toBe(true);
    width.resize(768);
    expect(narrow.value).toBe(false);
  });

  it('measures the page it is on, not its own box', async () => {
    const observed: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(target: Element) {
          observed.push(target);
        }
        disconnect() {}
      },
    );
    const wrapper = mount(defineComponent(() => () => h('div', { class: 'ion-page', 'data-testid': 'page' }, [h(Piece)])));
    await flushPromises();
    expect(observed).toEqual([wrapper.get('[data-testid="page"]').element]);
  });

  // A piece painted outside the screen, as the content of a popover is, cannot tell: the screen that opens it can.
  it('outside a page it does not measure, and is never narrow', async () => {
    const width = barOfWidth(460);
    mount(Piece, { attachTo: document.body });
    await flushPromises();
    expect(width.observed()).toBe(0);
    expect(narrow.value).toBe(false);
  });

  it('a page Ionic keeps hidden under the next one (no width) stays as it was', async () => {
    const { width } = await mountOnPage(1280);
    width.resize(0);
    expect(narrow.value).toBe(false);
  });

  // A piece whose root its `v-if` leaves out at first, as a bar action shown only on a narrow page.
  it('a piece with nothing painted yet still measures the page around it', async () => {
    barOfWidth(460);
    let own: Ref<boolean> | undefined;
    const Hidden = defineComponent(() => {
      own = useNarrowPage();
      return () => (own?.value ? h('button') : null);
    });
    mount(defineComponent(() => () => h('div', { class: 'ion-page' }, [h(Hidden)])), { attachTo: document.body });
    await flushPromises();
    expect(own?.value).toBe(true);
  });

  // The rows of the bar's «⋮» and a popover's content are painted outside the page, yet belong to its screen.
  it('what the screen opens outside its page gets the answer of the screen, measured once', async () => {
    const width = barOfWidth(460);
    let opened: Ref<boolean> | undefined;
    const Opened = defineComponent(() => {
      opened = useNarrowPage();
      return () => h('span');
    });
    const Screen = defineComponent(() => {
      narrow = useNarrowPage();
      return () => h('div', { class: 'ion-page' }, [h(Teleport, { to: 'body' }, [h(Opened)])]);
    });
    mount(Screen, { attachTo: document.body });
    await flushPromises();
    expect(narrow.value).toBe(true);
    expect(opened?.value).toBe(true);
    expect(width.observed()).toBe(1);
  });

  it('stops measuring when the screen goes', async () => {
    const { wrapper, width } = await mountOnPage(460);
    expect(width.observed()).toBe(1);
    wrapper.unmount();
    expect(width.observed()).toBe(0);
  });
});
