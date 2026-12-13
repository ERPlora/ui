import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import { MODES, mountPiece, unmountAll } from './__tests__/harness';
import InboxComposerBar from './InboxComposerBar.vue';

const mountBar = (props: Record<string, unknown> = {}): VueWrapper =>
  mountPiece(InboxComposerBar, { props: { modes: MODES, invite: 'Write a reply…', testid: 'composer', ...props } });

afterEach(unmountAll);

describe('InboxComposerBar', () => {
  it('invites to write in the first way, and opens it', async () => {
    const wrapper = mountBar();
    const invite = wrapper.get('[data-testid="composer-invite"]');
    expect(invite.text()).toBe('Write a reply…');
    await invite.trigger('click');
    expect(wrapper.emitted('open')).toEqual([['reply']]);
  });

  it('beside it, the other ways as their icon alone, named for a screen reader and the mouse', async () => {
    const wrapper = mountBar();
    const shortcuts = wrapper.findAll('[data-testid^="composer-shortcut-"]');
    expect(shortcuts.map((each) => [each.attributes('aria-label'), each.attributes('title'), each.text()])).toEqual([
      ['Reply all', 'Reply all', ''],
      ['Forward', 'Forward', ''],
      ['Internal note', 'Internal note', ''],
    ]);
    await shortcuts[2].trigger('click');
    expect(wrapper.emitted('open')).toEqual([['note']]);
  });

  it('with a single way, is the invitation alone', () => {
    expect(mountBar({ modes: MODES.slice(0, 1) }).findAll('[data-testid^="composer-shortcut-"]')).toHaveLength(0);
  });
});
