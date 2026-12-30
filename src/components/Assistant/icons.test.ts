// The icons of the assistant's composer that the shell's registry does not name: baked into the
// bundle as the shell bakes its own, never fetched (CSP: nothing but `data:`).
import { describe, expect, it } from 'vitest';

import { resolveIcon } from '../../shell/icons';
import { ASSISTANT_ICONS, MODE_ICONS } from './icons';

describe('ASSISTANT_ICONS', () => {
  it('are SVG baked as data: URLs, one for each control', () => {
    expect(Object.keys(ASSISTANT_ICONS).sort()).toEqual(['attach', 'stop']);
    for (const url of Object.values(ASSISTANT_ICONS)) {
      expect(url.startsWith('data:image/svg+xml;utf8,<svg')).toBe(true);
    }
  });
});

describe('MODE_ICONS', () => {
  it('are baked in the bundle, a different one for each mode', () => {
    const [server, browser] = [resolveIcon(MODE_ICONS.server), resolveIcon(MODE_ICONS.browser)];
    expect(server).toMatch(/^data:image\/svg\+xml;utf8,<svg/);
    expect(browser).toMatch(/^data:image\/svg\+xml;utf8,<svg/);
    expect(browser).not.toBe(server);
  });
});
