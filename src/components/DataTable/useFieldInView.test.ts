// The on-screen keyboard leaves a tablet held sideways little more than the panel's header and footer: the field the
// person types in, or the options found under it, stayed behind the footer or the keyboard. happy-dom lays nothing
// out, so this pins when the panel asks the browser to bring the field into view; the Hub's browser test measures it.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { mockResizeObserver } from '../../testing/dataTable';
import { useFieldInView } from './useFieldInView';

const SKIP_SCROLL_ASSIST = 'data-ionic-skip-scroll-assist';

let sizes: { fire: () => void };
let keyboard: EventTarget;
let brought: string[];

beforeEach(() => {
  sizes = mockResizeObserver();
  keyboard = new EventTarget();
  vi.stubGlobal('visualViewport', keyboard);
  brought = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element, how) {
    brought.push(`${this.id} ${JSON.stringify(how)}`);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/** A panel as the table paints it: its header, two fields (a text box and a search box with its options) and its footer. */
function mountPanel() {
  const Panel = defineComponent({
    setup() {
      const { onFocusIn, onFocusOut } = useFieldInView();
      return () =>
        h('aside', { onFocusinCapture: onFocusIn, onFocusoutCapture: onFocusOut }, [
          h('header', [h('button', { id: 'close' })]),
          h('div', { class: 'data-table__drawer-body' }, [
            h('div', { id: 'key' }, [h('input', { id: 'key-box' }), h('button', { id: 'key-clear' })]),
            h('div', { id: 'method' }, [h('label'), h('input', { id: 'method-box' }), h('ul', { id: 'method-options' })]),
          ]),
        ]);
    },
  });
  const wrapper = mount(Panel, { attachTo: document.body });
  const focus = (id: string) => wrapper.get<HTMLElement>(`#${id}`).element.focus();
  const box = (id: string) => wrapper.get<HTMLInputElement>(`#${id}`).element;
  return { wrapper, focus, box };
}

const inView = (...parts: string[]) => parts.map((id) => `${id} {"block":"nearest"}`);
const METHOD = inView('method', 'method-options', 'method-box');
const FIELD_KEY = inView('key', 'key-clear', 'key-box');

/** What was brought into view since the last time this was asked. */
function taken(): string[] {
  return brought.splice(0);
}

describe('useFieldInView', () => {
  it('a field that takes the cursor comes into view: whole, then what is under its box, and the box last, which stays with no room for all', () => {
    const { focus } = mountPanel();
    focus('method-box');
    expect(taken(), 'nothing moves under the finger that is still on the box').toEqual([]);
    sizes.fire();
    expect(taken()).toEqual(METHOD);
  });

  it('the options found under the box grow the field: it comes into view again', () => {
    const { focus } = mountPanel();
    focus('method-box');
    sizes.fire();
    taken();
    sizes.fire();
    expect(taken()).toEqual(METHOD);
  });

  it('the keyboard opening over the field brings it into view', () => {
    const { focus } = mountPanel();
    focus('key-box');
    keyboard.dispatchEvent(new Event('resize'));
    expect(taken()).toEqual(FIELD_KEY);
  });

  it('follows the cursor from one field to the next', () => {
    const { focus } = mountPanel();
    focus('key-box');
    focus('method-box');
    sizes.fire();
    expect(taken()).toEqual(METHOD);
  });

  it('without the cursor in a field, nothing moves', () => {
    const { focus, box } = mountPanel();
    keyboard.dispatchEvent(new Event('resize'));
    focus('close');
    sizes.fire();
    keyboard.dispatchEvent(new Event('resize'));
    expect(taken(), 'the cursor on «Close»').toEqual([]);

    focus('key-box');
    box('key-box').blur();
    sizes.fire();
    keyboard.dispatchEvent(new Event('resize'));
    expect(taken(), 'the box let the cursor go').toEqual([]);
  });

  it('the panel closed, the keyboard moves nothing', () => {
    const { wrapper, focus } = mountPanel();
    focus('key-box');
    wrapper.unmount();
    sizes.fire();
    keyboard.dispatchEvent(new Event('resize'));
    expect(taken()).toEqual([]);
  });

  it.each([
    ['the cursor', 'key-box'],
    ['the focus on the button that clears it', 'key-clear'],
  ])('%s: Ionic finds its box marked to be left where it is, and only for as long', (_what, focused) => {
    const { wrapper, focus, box } = mountPanel();
    const heard: (string | null)[] = [];
    // As Ionic listens: on the field itself, while the event goes up.
    wrapper.get('#key').element.addEventListener('focusin', () => heard.push(box('key-box').getAttribute(SKIP_SCROLL_ASSIST)));
    focus(focused);
    expect(heard).toEqual(['true']);
    box(focused).blur();
    expect(box('key-box').hasAttribute(SKIP_SCROLL_ASSIST)).toBe(false);
  });
});
