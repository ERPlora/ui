import { shareSocialOutline } from 'ionicons/icons';
import { describe, expect, it } from 'vitest';

import { ION_ICONS, resolveIcon } from './icons';
import { SHARE_ION_ICONS } from './share-icons';

describe('SHARE_ION_ICONS', () => {
  it('are the Ionicons of handing a file to the device’s share menu, frozen and part of the shell registry', () => {
    expect(Object.isFrozen(SHARE_ION_ICONS)).toBe(true);
    expect(Object.keys(SHARE_ION_ICONS)).toEqual(['share-social-outline']);
    for (const [name, src] of Object.entries(SHARE_ION_ICONS)) expect(ION_ICONS[name], name).toBe(src);
  });

  it('paint the share icon of Android, the devices the Hub runs on, offline', () => {
    expect(resolveIcon('ion:share-social-outline')).toBe(shareSocialOutline);
    expect(resolveIcon('ion:share-social-outline')).toMatch(/^data:image\/svg\+xml;utf8,<svg /);
  });
});
