// Leaving the page altogether (the browser's Back on the first page of the visit, a reload, the tab closed) never goes
// through the router: with something unsaved, the browser is told to ask with its own question. The installed app has
// no such question to show, so there it is never asked.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { askedOnUnload } from './__tests__/unload';
import { useAskBeforeUnload } from './ask-before-unload';
import { applySurface } from './surface';

const unsaved = ref(false);

function mountAsking() {
  return mount({
    setup() {
      useAskBeforeUnload(unsaved);
      return () => null;
    },
  });
}

afterEach(() => {
  unsaved.value = false;
  applySurface('web');
});

describe('useAskBeforeUnload', () => {
  it('asks while there is something unsaved, and only then', () => {
    const wrapper = mountAsking();
    expect(askedOnUnload()).toBe(false);
    unsaved.value = true;
    expect(askedOnUnload()).toBe(true);
    unsaved.value = false;
    expect(askedOnUnload()).toBe(false);
    wrapper.unmount();
  });

  it('asks no more once the component is gone', () => {
    const wrapper = mountAsking();
    unsaved.value = true;
    wrapper.unmount();
    expect(askedOnUnload()).toBe(false);
  });

  it.each([
    ['web', true],
    ['account', true],
    ['mobile', false],
    ['desktop', false],
  ] as const)('on the surface %s, asks: %s', (surface, asks) => {
    const wrapper = mountAsking();
    applySurface(surface);
    unsaved.value = true;
    expect(askedOnUnload()).toBe(asks);
    wrapper.unmount();
  });

  it('does not hold back a page that leaves on its own, with nobody there to answer', async () => {
    vi.resetModules();
    const page = await import('./ask-before-unload');
    const wrapper = mount({
      setup() {
        page.useAskBeforeUnload(true);
        return () => null;
      },
    });
    expect(askedOnUnload()).toBe(true);
    page.leaveWithoutAsking();
    expect(askedOnUnload()).toBe(false);
    wrapper.unmount();
  });
});
