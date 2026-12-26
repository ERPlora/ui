import { afterEach, describe, expect, it, vi } from 'vitest';

import { appFrame } from './app-frame';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('appFrame', () => {
  it('is the box of the app, shorter than the window while the keyboard of an iPhone is up', () => {
    const app = document.body.appendChild(document.createElement('ion-app'));
    vi.spyOn(app, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 120, 375, 377));

    expect(appFrame()).toEqual({ top: 120, bottom: 497 });
  });

  it('is the window on a page without the app', () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(762);

    expect(appFrame()).toEqual({ top: 0, bottom: 762 });
  });
});
