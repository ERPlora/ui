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
    expect(popover(wrapper).props('isOpen')).toBe(false);
    popover(wrapper).vm.$emit('didDismiss');
    expect(wrapper.emitted('update:mode')).toEqual([['forward']]);
  });

  it('says the way picked only once the menu has closed, so a page that swaps the composer leaves no menu behind', async () => {
    const wrapper = mountMode();
    await trigger(wrapper).trigger('click');
    await wrapper.get('[data-testid="composer-mode-reply"]').trigger('click');
    expect(wrapper.emitted('update:mode')).toBeUndefined();
    popover(wrapper).vm.$emit('didDismiss');
    popover(wrapper).vm.$emit('didDismiss');
    expect(wrapper.emitted('update:mode')).toEqual([['reply']]);
  });

  it('says nothing when the menu closes without a pick, or on the way already chosen', async () => {
    const wrapper = mountMode();
    await trigger(wrapper).trigger('click');
    popover(wrapper).vm.$emit('didDismiss');
    await trigger(wrapper).trigger('click');
    await wrapper.get('[data-testid="composer-mode-reply-all"]').trigger('click');
    popover(wrapper).vm.$emit('didDismiss');
    expect(wrapper.emitted('update:mode')).toBeUndefined();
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

  describe('with two ways, as WhatsApp and the Chat have', () => {
    const TWO = [MODES[0], MODES[3]];
    const segment = (wrapper: VueWrapper) => wrapper.get('[data-testid="composer-mode"]');

    it('is a segment of one tap, the current one chosen, instead of the menu', () => {
      const wrapper = mountMode({ modes: TWO, mode: 'reply' });
      expect(segment(wrapper).element.tagName).toBe('ION-SEGMENT');
      expect((segment(wrapper).element as HTMLElement & { value?: string }).value).toBe('reply');
      expect(wrapper.findAll('ion-segment-button').map(said)).toEqual(['Reply', 'Internal note']);
      expect(wrapper.findComponent(PopoverStub).exists()).toBe(false);
    });

    it('switches to the one tapped, and to none while the composer is locked', async () => {
      const wrapper = mountMode({ modes: TWO, mode: 'reply' });
      segment(wrapper).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'note' } }));
      segment(wrapper).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'reply' } }));
      await nextTick();
      expect(wrapper.emitted('update:mode')).toEqual([['note']]);
      expect((segment(mountMode({ modes: TWO, disabled: true })).element as Control).disabled).toBe(true);
    });
  });
});
