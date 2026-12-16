import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import DateTimeField from '../DateTimeField/DateTimeField.vue';
import FormModal from '../FormModal/FormModal.vue';
import { mountPiece, prop, unmountAll } from './__tests__/harness';
import * as components from '../index';
import SendLaterDialog from './SendLaterDialog.vue';

vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('../FormModal/__tests__/ionModalStub');
  return { ...(await importOriginal<typeof import('@ionic/vue')>()), IonModal: IonModalStub };
});

// 11:00 on Sunday 13 December in Madrid.
const NOW = new Date('2026-12-13T10:00:00Z');

/** The dialog's content exists once Ionic has presented it. */
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function mountDialog(props: Record<string, unknown> = {}, locale = 'en'): Promise<VueWrapper> {
  const wrapper: VueWrapper = mountPiece(SendLaterDialog, {
    props: { open: true, 'onUpdate:open': (value: boolean) => wrapper.setProps({ open: value }), timeZone: 'Europe/Madrid', now: NOW, testid: 'later', ...props },
    locale,
  });
  await settle();
  return wrapper;
}

const field = (wrapper: VueWrapper) => wrapper.getComponent(DateTimeField);
const modal = (wrapper: VueWrapper) => wrapper.getComponent(FormModal);

async function pick(wrapper: VueWrapper, value: string): Promise<void> {
  field(wrapper).vm.$emit('update:modelValue', value);
  await nextTick();
}

afterEach(() => {
  unmountAll();
  document.body.innerHTML = '';
});

describe('SendLaterDialog', () => {
  it('is offered to the pages, to change the time of what is already scheduled from a row or a thread', () => {
    expect(components.SendLaterDialog).toBe(SendLaterDialog);
  });

  it('asks for a day and a time from now on, on the business’s clock, starting at 9:00 tomorrow', async () => {
    const wrapper = await mountDialog();
    expect(modal(wrapper).props()).toMatchObject({ title: 'Send later', submitLabel: 'Schedule', size: 'sm', submitDisabled: false });
    expect(field(wrapper).props()).toMatchObject({ modelValue: '2026-12-14T09:00', label: 'Day', min: '2026-12-13T11:00', max: undefined, required: true });
    const spanish = await mountDialog({}, 'es');
    expect(modal(spanish).props()).toMatchObject({ title: 'Enviar más tarde', submitLabel: 'Programar' });
    expect(field(spanish).props('label')).toBe('Día');
  });

  it('hands the page the instant picked and closes', async () => {
    const wrapper = await mountDialog();
    await pick(wrapper, '2026-12-16T13:30');
    modal(wrapper).vm.$emit('submit');
    await nextTick();
    expect(wrapper.emitted('schedule')).toEqual([['2026-12-16T12:30:00.000Z']]);
    expect(prop(wrapper, 'open')).toBe(false);
  });

  it('says what is missing and does not schedule a half-picked or past time', async () => {
    const wrapper = await mountDialog();
    await pick(wrapper, '');
    expect(modal(wrapper).props()).toMatchObject({ submitDisabled: true, submitHint: 'Pick the day and the time.' });
    await pick(wrapper, '2026-12-13T10:59');
    expect(modal(wrapper).props()).toMatchObject({ submitDisabled: true, submitHint: 'Pick a time from now on.' });
    modal(wrapper).vm.$emit('submit');
    expect(wrapper.emitted('schedule')).toBeUndefined();
    await pick(wrapper, '2026-12-13T11:05');
    expect(modal(wrapper).props('submitDisabled')).toBe(false);
  });

  it('stops at the latest instant the page allows, with the page’s notice under the day', async () => {
    const wrapper = await mountDialog({ max: '2026-12-14T08:32:00Z', notice: 'WhatsApp lets you write freely until 14/12 at 9:32' });
    expect(field(wrapper).props()).toMatchObject({ modelValue: '2026-12-14T09:00', max: '2026-12-14T09:32', helperText: 'WhatsApp lets you write freely until 14/12 at 9:32' });
    await pick(wrapper, '2026-12-14T09:40');
    expect(modal(wrapper).props()).toMatchObject({ submitDisabled: true, submitHint: 'Pick a time no later than Dec 14, 2026, 9:32 AM.' });
  });

  it('starts empty when 9:00 tomorrow is already past the latest instant', async () => {
    expect(field(await mountDialog({ max: '2026-12-13T20:00:00Z' })).props('modelValue')).toBe('');
  });

  it('asks «Discard changes?» before it closes with another day or time picked; as it opened, it closes at once', async () => {
    const wrapper = await mountDialog();
    const mayClose = modal(wrapper).props('canDismiss') as () => Promise<boolean>;
    expect(await mayClose()).toBe(true);
    await pick(wrapper, '2026-12-20T10:00');
    const answer = mayClose();
    await settle();
    expect(document.querySelector('.ep-confirm-dialog .ep-form-modal__title')?.textContent?.trim()).toBe('Discard changes?');
    document.querySelector<HTMLElement>('.ep-confirm-dialog .ep-form-modal__cancel')?.click();
    expect(await answer).toBe(false);
  });

  it('starts again from 9:00 tomorrow each time it opens', async () => {
    const wrapper = await mountDialog();
    await pick(wrapper, '2026-12-20T10:00');
    await wrapper.setProps({ open: false });
    await settle();
    await wrapper.setProps({ open: true });
    await settle();
    expect(field(wrapper).props('modelValue')).toBe('2026-12-14T09:00');
  });
});
