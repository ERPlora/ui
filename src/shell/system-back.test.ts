// The system Back (Android's, on the installed app) closes a screen's own layers — parts of the page, not Ionic
// overlays, which the shell cannot see: on every press the shell dispatches a cancelable `erplora:back` on `window`; a
// screen with something open closes its TOPMOST layer and calls `preventDefault()`, and the shell keeps the screen.
// Nothing open: the shell's own Back.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, effectScope, type EffectScope, h, nextTick, shallowRef } from 'vue';

import { askSystemBack, BACK_LAYER_EVENT, SHELL_BACK_EVENT, type SystemBackOptions, useSystemBack } from './system-back';

const scopes: EffectScope[] = [];
const wrappers: VueWrapper[] = [];

afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  document.body.replaceChildren();
});

/** A layer of a screen: open or not, closed by `useSystemBack` the way its own ✕ would. */
function layer(open = false, options?: SystemBackOptions) {
  const shown = shallowRef(open);
  const scope = effectScope();
  scope.run(() => useSystemBack(shown, () => (shown.value = false), options));
  scopes.push(scope);
  return { shown, scope };
}

/** A layer drawn by a component on a page of Ionic's stack (`ion-page`): a screen pushed over it keeps it mounted. */
function layerOnPage(open = false, { fragment = false } = {}) {
  const page = document.createElement('div');
  page.className = 'ion-page';
  document.body.append(page);
  const shown = shallowRef(open);
  const Layer = defineComponent({
    setup() {
      useSystemBack(shown, () => (shown.value = false));
      return () => (fragment ? [h('div'), h('div')] : h('div'));
    },
  });
  wrappers.push(mount(Layer, { attachTo: page }));
  return { shown, page };
}

/** One press of the system Back, as the shell asks: `true` when the app took it. */
function pressBack(): boolean {
  const ask = new CustomEvent(SHELL_BACK_EVENT, { cancelable: true });
  window.dispatchEvent(ask);
  return ask.defaultPrevented;
}

describe('useSystemBack', () => {
  it('an open layer is closed by Back, which the app takes: the screen stays', () => {
    const menu = layer(true);
    expect(pressBack()).toBe(true);
    expect(menu.shown.value).toBe(false);
  });

  it('a closed layer leaves Back to the shell', async () => {
    const menu = layer();
    expect(pressBack()).toBe(false);
    menu.shown.value = true;
    await nextTick();
    menu.shown.value = false;
    await nextTick();
    expect(pressBack()).toBe(false);
  });

  it('closes the topmost first: the last one opened, then the one under it, then Back is the shell’s again', async () => {
    const drawer = layer();
    const checks = layer();
    drawer.shown.value = true;
    checks.shown.value = true;
    await nextTick();
    expect(pressBack()).toBe(true);
    expect(checks.shown.value).toBe(false);
    expect(drawer.shown.value).toBe(true);
    await nextTick();
    expect(pressBack()).toBe(true);
    expect(drawer.shown.value).toBe(false);
    await nextTick();
    expect(pressBack()).toBe(false);
  });

  it('one press closes one layer, and a second one before the screen repaints closes the next', () => {
    const drawer = layer(true);
    const checks = layer(true);
    expect(pressBack()).toBe(true);
    expect([drawer.shown.value, checks.shown.value]).toEqual([true, false]);
    expect(pressBack()).toBe(true);
    expect([drawer.shown.value, checks.shown.value]).toEqual([false, false]);
    expect(pressBack()).toBe(false);
  });

  it('a Back something else already took is left alone', () => {
    // Heard before the screen's: it took the press.
    const before = (event: Event) => event.preventDefault();
    window.addEventListener(SHELL_BACK_EVENT, before);
    const menu = layer(true);
    try {
      pressBack();
      expect(menu.shown.value).toBe(true);
    } finally {
      window.removeEventListener(SHELL_BACK_EVENT, before);
    }
  });

  it('a layer that goes away open (its screen left) no longer answers', () => {
    const menu = layer(true);
    menu.scope.stop();
    expect(pressBack()).toBe(false);
    expect(menu.shown.value).toBe(true);
  });

  it('a layer left open under another screen (Ionic keeps the screen under it mounted, hidden) leaves Back to the shell, and answers again back on view', () => {
    const drawer = layerOnPage(true);
    drawer.page.classList.add('ion-page-hidden');
    expect(pressBack()).toBe(false);
    expect(drawer.shown.value).toBe(true);
    drawer.page.classList.remove('ion-page-hidden');
    expect(pressBack()).toBe(true);
    expect(drawer.shown.value).toBe(false);
  });

  it('a layer whose component draws several roots is seen on its hidden screen too', () => {
    const checks = layerOnPage(true, { fragment: true });
    checks.page.classList.add('ion-page-hidden');
    expect(pressBack()).toBe(false);
    expect(checks.shown.value).toBe(true);
  });

  it('Back passes over a layer of a hidden screen to the one on view', () => {
    const menu = layerOnPage(true);
    const drawer = layerOnPage(true);
    drawer.page.classList.add('ion-page-hidden');
    expect(pressBack()).toBe(true);
    expect([menu.shown.value, drawer.shown.value]).toEqual([false, true]);
    expect(pressBack()).toBe(false);
  });
});

describe('the browser’s own Back', () => {
  const browserBack = () => askSystemBack({ from: 'browser' });

  it('closes an open layer, as Android’s does', () => {
    const drawer = layer(true);
    expect(browserBack()).toBe(true);
    expect(drawer.shown.value).toBe(false);
    expect(browserBack()).toBe(false);
  });

  it('leaves alone a layer the browser’s Back is not for, which Android’s still closes', () => {
    const panel = layer(true, { browser: false });
    expect(browserBack()).toBe(false);
    expect(panel.shown.value).toBe(true);
    expect(askSystemBack()).toBe(true);
    expect(panel.shown.value).toBe(false);
  });

  it('passes over it to the layer under it', () => {
    const drawer = layer(true);
    const panel = layer(true, { browser: false });
    expect(browserBack()).toBe(true);
    expect([drawer.shown.value, panel.shown.value]).toEqual([false, true]);
  });

  it('reads whether it is for the layer on each press', () => {
    const inAddress = shallowRef(true);
    const panel = layer(true, { browser: () => !inAddress.value });
    expect(browserBack()).toBe(false);
    inAddress.value = false;
    expect(browserBack()).toBe(true);
    expect(panel.shown.value).toBe(false);
  });
});

// The browser's Back only reaches the page when the history has a step for it: the shell adds one as a layer opens.
describe('a layer says it opens', () => {
  let said = 0;
  const count = () => (said += 1);

  beforeEach(() => {
    said = 0;
    window.addEventListener(BACK_LAYER_EVENT, count);
  });
  afterEach(() => window.removeEventListener(BACK_LAYER_EVENT, count));

  it('each time it opens, not when it closes, and its Back already closes it', () => {
    const drawer = layer();
    expect(said).toBe(0);
    window.addEventListener(BACK_LAYER_EVENT, () => expect(pressBack()).toBe(true), { once: true });
    drawer.shown.value = true;
    expect([said, drawer.shown.value]).toEqual([1, false]);
    drawer.shown.value = true;
    expect(said).toBe(2);
  });

  it('one open from the start too', () => {
    layer(true);
    expect(said).toBe(1);
  });

  it('not one the browser’s Back is not for', () => {
    layer(true, { browser: false });
    expect(said).toBe(0);
  });
});
