import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { PopoverStub } from '../../testing/ionic';
import * as components from '../index';
import { mountPiece, said, unmountAll } from './__tests__/harness';
import SendLaterButton from './SendLaterButton.vue';
import SendLaterDialog from './SendLaterDialog.vue';

type Control = HTMLElement & { disabled?: boolean };

// 11:00 on Sunday 13 December in Madrid.
const NOW = new Date('2026-12-13T10:00:00Z');

const mountButton = (props: Record<string, unknown> = {}, locale = 'en'): VueWrapper =>
  mountPiece(SendLaterButton, { props: { timeZone: 'Europe/Madrid', now: NOW, testid: 'later', ...props }, locale, stubs: { SendLaterDialog: true } });

const button = (wrapper: VueWrapper) => wrapper.get('[data-testid="later"]');
const option = (wrapper: VueWrapper, id: string) => wrapper.get(`[data-testid="later-${id}"]`);
const popover = (wrapper: VueWrapper) => wrapper.getComponent(PopoverStub);

async function openMenu(wrapper: VueWrapper): Promise<void> {
  await button(wrapper).trigger('click');
  await nextTick();
}

/** Ionic closes the menu: first `willDismiss`, then, once it has gone, `didDismiss`. */
async function menuGone(wrapper: VueWrapper): Promise<void> {
  popover(wrapper).vm.$emit('willDismiss');
  await nextTick();
  popover(wrapper).vm.$emit('didDismiss');
  await nextTick();
}

afterEach(unmountAll);

describe('SendLaterButton', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.SendLaterButton).toBe(SendLaterButton);
  });

  it('is the clock alone, named «Send later», which opens a menu', async () => {
    const wrapper = mountButton();
    expect(button(wrapper).attributes()).toMatchObject({ 'aria-label': 'Send later', title: 'Send later', 'aria-haspopup': 'menu' });
    expect(button(wrapper).text()).toBe('');
    expect(mountButton({}, 'es').get('[data-testid="later"]').attributes('aria-label')).toBe('Enviar más tarde');
    expect(popover(wrapper).props('isOpen')).toBe(false);
    await openMenu(wrapper);
    expect(popover(wrapper).props('isOpen')).toBe(true);
  });

  it('offers tomorrow at 8:00 and at 13:00 and a day and time of one’s own, each with its icon and its words', async () => {
    const wrapper = mountButton();
    await openMenu(wrapper);
    expect(['morning', 'noon', 'pick'].map((id) => said(option(wrapper, id)))).toEqual([
      'Tomorrow at 8:00 AM',
      'Tomorrow at 1:00 PM',
      'Pick date and time',
    ]);
    expect(option(wrapper, 'noon').find('ion-icon').exists()).toBe(true);
    const spanish = mountButton({}, 'es');
    await openMenu(spanish);
    expect(['morning', 'noon', 'pick'].map((id) => said(option(spanish, id)))).toEqual([
      'Mañana a las 8:00',
      'Mañana a las 13:00',
      'Elegir fecha y hora',
    ]);
  });

  it('schedules a quick hour on the business’s clock and closes the menu', async () => {
    const wrapper = mountButton();
    await openMenu(wrapper);
    await option(wrapper, 'morning').trigger('click');
    await nextTick();
    expect(wrapper.emitted('schedule')).toEqual([['2026-12-14T07:00:00.000Z']]);
    expect(popover(wrapper).props('isOpen')).toBe(false);
    await openMenu(wrapper);
    await option(wrapper, 'noon').trigger('click');
    expect(wrapper.emitted('schedule')?.[1]).toEqual(['2026-12-14T12:00:00.000Z']);
  });

  it('opens the dialog once the menu has gone, and passes on the instant picked there', async () => {
    const wrapper = mountButton({ max: '2026-12-14T08:32:00Z', notice: 'Until 9:32' });
    const dialog = () => wrapper.getComponent(SendLaterDialog);
    await openMenu(wrapper);
    await option(wrapper, 'pick').trigger('click');
    await nextTick();
    expect(dialog().props('open')).toBe(false);
    await menuGone(wrapper);
    expect(dialog().props()).toMatchObject({ open: true, timeZone: 'Europe/Madrid', now: NOW, max: '2026-12-14T08:32:00Z', notice: 'Until 9:32' });
    dialog().vm.$emit('schedule', '2026-12-14T08:00:00.000Z');
    expect(wrapper.emitted('schedule')).toEqual([['2026-12-14T08:00:00.000Z']]);
  });

  it('does not offer a quick hour past the latest instant the page allows', async () => {
    const wrapper = mountButton({ max: '2026-12-14T08:32:00Z' });
    await openMenu(wrapper);
    expect((option(wrapper, 'morning').element as Control).disabled).toBe(false);
    expect((option(wrapper, 'noon').element as Control).disabled).toBe(true);
    await option(wrapper, 'noon').trigger('click');
    expect(wrapper.emitted('schedule')).toBeUndefined();
  });

  it('with `pickOnly`, opens the day and time at once, without the menu', async () => {
    const wrapper = mountButton({ pickOnly: true, max: '2026-12-14T08:32:00Z' });
    expect(button(wrapper).attributes('aria-haspopup')).toBe('dialog');
    await button(wrapper).trigger('click');
    expect(popover(wrapper).props('isOpen')).toBe(false);
    expect(wrapper.getComponent(SendLaterDialog).props()).toMatchObject({ open: true, now: NOW, max: '2026-12-14T08:32:00Z' });
  });

  it('cannot be opened while the page says it cannot schedule', () => {
    expect((button(mountButton({ disabled: true })).element as Control).disabled).toBe(true);
  });
});
