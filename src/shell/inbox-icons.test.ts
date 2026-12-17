import { describe, expect, it } from 'vitest';

import { INBOX_ION_ICONS } from './inbox-icons';
import { ION_ICONS, resolveIcon } from './icons';

describe('INBOX_ION_ICONS', () => {
  it('are the Ionicons of the shared inbox pieces, frozen and part of the shell registry', () => {
    expect(Object.isFrozen(INBOX_ION_ICONS)).toBe(true);
    expect(Object.keys(INBOX_ION_ICONS).sort()).toEqual([
      'arrow-redo-outline',
      'ellipsis-horizontal',
      'git-branch-outline',
      'partly-sunny-outline',
    ]);
    for (const [name, src] of Object.entries(INBOX_ION_ICONS)) expect(ION_ICONS[name], name).toBe(src);
  });

  it('come with the icons an inbox gives its composer’s modes: reply, reply all, forward and internal note', () => {
    for (const name of ['ion:arrow-undo-outline', 'mdi:reply-all-outline', 'ion:arrow-redo-outline', 'material-symbols:sticky-note-2-outline']) {
      expect(resolveIcon(name), name).toMatch(/^data:image\/svg\+xml;utf8,<svg /);
    }
  });

  it('come with the icon of moving an email of a thread to a new conversation', () => {
    expect(resolveIcon('ion:git-branch-outline')).toMatch(/^data:image\/svg\+xml;utf8,<svg /);
  });
});
