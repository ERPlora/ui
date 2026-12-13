import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import { PopoverStub } from '../../testing/ionic';
import { MODES, mountPiece, said, unmountAll } from './__tests__/harness';
import InboxComposerMode from './InboxComposerMode.vue';

type Control = HTMLElement & { disabled?: boolean };

const mountMode = (props: Record<string, unknown> = {}): VueWrapper =>
  mountPiece(InboxComposerMode, { props: { modes: MODES, mode: 'reply-all', testid: 'composer', ...props } });

const trigger = (wrapper: VueWrapper) => wrapper.get('[data-testid="composer-mode"]');
const popover = (wrapper: VueWrapper) => wrapper.getComponent(PopoverStub);

afterEach(unmountAll);

describe('InboxComposerMode', () => {
  it('says the way being written in, with its icon and its words, as a menu button', () => {
    const wrapper = mountMode();
    expect(trigger(wrapper).text()).toBe('Reply all');
    expect(trigger(wrapper).attributes('aria-haspopup')).toBe('menu');
    expect(trigger(wrapper).findAllComponents(HubIcon).map((icon: VueWrapper) => (icon.props() as { name: string }).name)).toEqual([
      'mdi:reply-all-outline',
      'ion:chevron-down-outline',
    ]);
  });

  it('lists every way with its icon and its words, the current one marked, and switches to the one picked', async () => {
    const wrapper = mountMode();
    await trigger(wrapper).trigger('click');
    const options = wrapper.findAll('[data-testid^="composer-mode-"]');
    expect(options.map(said)).toEqual(['Reply', 'Reply all', 'Forward', 'Internal note']);
    expect(options.map((each) => each.attributes('aria-current'))).toEqual([undefined, 'true', undefined, undefined]);
    expect((options[2].findComponent(HubIcon).props() as { name: string }).name).toBe('ion:arrow-redo-outline');
    await options[2].trigger('click');
    expect(wrapper.emitted('update:mode')).toEqual([['forward']]);
    expect(popover(wrapper).props('isOpen')).toBe(false);
  });

  it('closes as Ionic begins to close it', async () => {
    const wrapper = mountMode();
    await trigger(wrapper).trigger('click');
    popover(wrapper).vm.$emit('willDismiss');
    await nextTick();
    expect(popover(wrapper).props('isOpen')).toBe(false);
  });

  it('cannot be changed while the composer is locked', () => {
    expect((trigger(mountMode({ disabled: true })).element as Control).disabled).toBe(true);
  });
});
