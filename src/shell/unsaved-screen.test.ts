// A part of a screen that holds changes the person has not saved signs up from its setup with whether it holds any now;
// the screen's bar asks, before the screen is left, whether any part of ITS screen (its `ion-page`) holds changes.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component, defineComponent, effectScope, h, nextTick, ref } from 'vue';

import { askedOnUnload } from './__tests__/unload';
import { unsavedOn, useUnsavedScreen } from './unsaved-screen';

const dirty = ref(false);

const Part: Component = {
  setup() {
    useUnsavedScreen(dirty);
    return () => h('form', { class: 'part' });
  },
};

/** Two screens side by side, as Ionic keeps one under the next: the part sits on the first. */
const Screens = defineComponent({
  props: { withPart: { type: Boolean, default: true } },
  setup(props) {
    return () => [
      h('div', { class: 'ion-page', id: 'first' }, [h('header', { class: 'bar' }), props.withPart ? h(Part) : null]),
      h('div', { class: 'ion-page', id: 'second' }, [h('header', { class: 'bar' })]),
    ];
  },
});

const mounted: VueWrapper[] = [];
const bar = (screen: string): Element => document.querySelector(`#${screen} .bar`)!;

function mountScreens(props: Record<string, unknown> = {}) {
  const wrapper = mount(Screens, { props, attachTo: document.body });
  mounted.push(wrapper);
  return wrapper;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  dirty.value = false;
  document.body.innerHTML = '';
});

describe('useUnsavedScreen', () => {
  it('holds its own screen while it says it has changes, and only then', async () => {
    mountScreens();
    expect(unsavedOn(bar('first'))).toBe(false);
    dirty.value = true;
    expect(unsavedOn(bar('first'))).toBe(true);
    dirty.value = false;
    expect(unsavedOn(bar('first'))).toBe(false);
  });

  it('never holds another screen: the one Ionic keeps under the next, or the next', () => {
    mountScreens();
    dirty.value = true;
    expect(unsavedOn(bar('second'))).toBe(false);
  });

  it('lets go when the part goes', async () => {
    const wrapper = mountScreens();
    dirty.value = true;
    await wrapper.setProps({ withPart: false });
    await nextTick();
    expect(unsavedOn(bar('first'))).toBe(false);
  });

  it('holds nothing outside a component: a form built in a test scope has no screen', () => {
    const scope = effectScope();
    expect(() => scope.run(() => useUnsavedScreen(() => true))).not.toThrow();
    mountScreens({ withPart: false });
    expect(unsavedOn(bar('first'))).toBe(false);
    scope.stop();
  });

  it('a bar outside any screen holds nothing', () => {
    mountScreens();
    dirty.value = true;
    const loose = document.createElement('header');
    document.body.append(loose);
    expect(unsavedOn(loose)).toBe(false);
  });

  it('leaving the page altogether asks while the screen on view has changes, and not once they are saved', () => {
    mountScreens();
    expect(askedOnUnload()).toBe(false);
    dirty.value = true;
    expect(askedOnUnload()).toBe(true);
    dirty.value = false;
    expect(askedOnUnload()).toBe(false);
  });

  it('a screen left with its changes discarded, which Ionic keeps hidden under the next, does not ask', () => {
    mountScreens();
    dirty.value = true;
    document.querySelector('#first')!.classList.add('ion-page-hidden');
    expect(askedOnUnload()).toBe(false);
  });
});
