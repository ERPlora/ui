// The tab width `bindTabbarPeek` publishes changes `scrollWidth`, and the fade on each edge depends on it. What must
// hold is the order: `syncTabbarOverflow` runs once the new width is on the strip; a call before it, or no call,
// leaves the fade describing the layout just replaced.
import { afterEach, describe, expect, it, vi } from 'vitest';

const seenWidths = vi.hoisted(() => [] as string[]);
vi.mock('./tabbar', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  syncTabbarOverflow: (segment: HTMLElement) => {
    seenWidths.push(segment.style.getPropertyValue('--ep-tabbar-min'));
  },
}));

import { bindTabbarPeek, peekTabWidth, type TabbarGeometry } from './tabbar-peek';

const SETTINGS_390: TabbarGeometry = {
  visibleWidth: 382,
  contentWidth: 464,
  firstTabLeft: 4,
  tabWidth: 88,
  tabPitch: 92,
  tabCount: 5,
};

function strip(geometry: TabbarGeometry): HTMLElement {
  const segment = document.createElement('ion-segment');
  for (let i = 0; i < geometry.tabCount; i += 1) {
    const tab = document.createElement('ion-segment-button');
    Object.defineProperty(tab, 'offsetLeft', { get: () => geometry.firstTabLeft + i * geometry.tabPitch });
    Object.defineProperty(tab, 'offsetWidth', { get: () => geometry.tabWidth });
    segment.appendChild(tab);
  }
  Object.defineProperty(segment, 'clientWidth', { get: () => geometry.visibleWidth });
  Object.defineProperty(segment, 'scrollWidth', { get: () => geometry.contentWidth });
  document.body.appendChild(segment);
  return segment;
}

afterEach(() => vi.unstubAllGlobals());

describe('bindTabbarPeek re-derives the edge fade after publishing the width', () => {
  it('calls syncTabbarOverflow with the new width already on the strip', () => {
    seenWidths.length = 0;
    const unbind = bindTabbarPeek(strip(SETTINGS_390));

    expect(seenWidths.length, 'the fade was never re-derived after the tabs changed width').toBeGreaterThan(0);
    expect(seenWidths.at(-1)).toBe(`${peekTabWidth(SETTINGS_390)}px`);
    unbind();
  });

  // Staff's six tabs slid at 320 and fit at 375, yet the last one stayed dimmed: the fade had been derived while the
  // tabs were still wide, and nothing derived it again once they gave that width up.
  it('calls it again once a strip that fits after widening has given its width up', () => {
    let resized = (): void => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
      callback();
      return 0;
    });
    const geometry = { ...SETTINGS_390 };
    const segment = strip(geometry);
    const unbind = bindTabbarPeek(segment);
    seenWidths.length = 0;

    geometry.visibleWidth = geometry.contentWidth;
    resized();

    expect(segment.style.getPropertyValue('--ep-tabbar-min')).toBe('');
    expect(seenWidths, 'the fade still describes the strip that slid').toEqual(['']);
    unbind();
  });
});
