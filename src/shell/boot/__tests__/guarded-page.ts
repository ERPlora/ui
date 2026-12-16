// A test page with the shell's guard of taps on it, and a tablet's taps on that page: what the guard's tests share.
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, vi } from 'vitest';
import { nextTick } from 'vue';

import { stopClicksOnDisabledButtons } from '../ionic-disabled-click';

/** Puts the guard on the page before each test of the file; after it, takes away the guard, what the test mounted and
 *  the globals it stubbed. Gives the list where a test keeps what it mounts. */
export function guardedPage(): VueWrapper[] {
  const mounted: VueWrapper[] = [];
  let release: () => void = () => undefined;
  beforeEach(() => {
    release = stopClicksOnDisabledButtons(document);
  });
  afterEach(() => {
    release();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });
  return mounted;
}

/** Lets Vue render and the page's promises and timers run. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** A tap on `el` touched at `at` (`timeStamp`), whenever the page gets to it. */
export function tap(el: Element, at: number): void {
  const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 });
  Object.defineProperty(event, 'timeStamp', { value: at });
  el.dispatchEvent(event);
}
