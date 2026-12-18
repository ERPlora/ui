import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { mountPiece, unmountAll } from './__tests__/harness';
import FilePicker from '../FilePicker/FilePicker.vue';
import InboxComposerFoot from './InboxComposerFoot.vue';

type Control = HTMLElement & { disabled?: boolean };

const mountFoot = (props: Record<string, unknown> = {}, locale = 'en', slots: Record<string, (props: never) => unknown> = {}): VueWrapper =>
  mountPiece(InboxComposerFoot, { props: { sendable: true, testid: 'composer', ...props }, locale, slots });

const part = (wrapper: VueWrapper, name: string) => wrapper.find(`[data-testid="composer-${name}"]`);
const off = (wrapper: VueWrapper, name: string) => (part(wrapper, name).element as Control).disabled === true;

afterEach(unmountAll);

describe('InboxComposerFoot', () => {
  it('is a row of icon-only buttons, each named for a screen reader and the mouse', () => {
    const wrapper = mountFoot({ attachable: true, assistant: true });
    const named = ['attach', 'assistant', 'discard', 'send'].map((name) => {
      const button = part(wrapper, name);
      return [button.attributes('aria-label'), button.attributes('title'), button.text()];
    });
    expect(named).toEqual([
      ['Attach', 'Attach', ''],
      ['Write with the assistant', 'Write with the assistant', ''],
      ['Discard the draft', 'Discard the draft', ''],
      ['Send', 'Send', ''],
    ]);
    expect(mountFoot({ attachable: true }, 'es').get('[data-testid="composer-send"]').attributes('aria-label')).toBe('Enviar');
  });

  it('offers attach and the assistant only where the channel has them', () => {
    const wrapper = mountFoot();
    expect([part(wrapper, 'attach').exists(), part(wrapper, 'assistant').exists()]).toEqual([false, false]);
  });

  it('asks for what each button does', async () => {
    const wrapper = mountFoot({ assistant: true });
    await part(wrapper, 'assistant').trigger('click');
    await part(wrapper, 'discard').trigger('click');
    await part(wrapper, 'send').trigger('click');
    expect([wrapper.emitted('assist'), wrapper.emitted('discard'), wrapper.emitted('send')]).toEqual([[[]], [[]], [[]]]);
  });

  it('attaches with the file picker, several files at once, titled «Attach»', () => {
    const picker = mountFoot({ attachable: true, accept: 'image/*' }).findComponent(FilePicker);
    expect(picker.exists() && [picker.props('title'), picker.props('accept'), picker.props('multiple')]).toEqual(['Attach', 'image/*', true]);
  });

  it('opens the device’s file chooser and hands over the files chosen, ready for the same file again', async () => {
    const wrapper = mountFoot({ attachable: true, accept: 'image/*' });
    const input = part(wrapper, 'attach-input').element as HTMLInputElement;
    const chooser = vi.spyOn(input, 'click');
    await part(wrapper, 'attach').trigger('click');
    expect(chooser).toHaveBeenCalledOnce();
    expect(input.accept).toBe('image/*');
    const file = new File(['menu'], 'menu.pdf');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(wrapper.emitted('files')).toEqual([[[file]]]);
    expect(input.value).toBe('');
  });

  it('says where the draft stands', () => {
    const status = (props: Record<string, unknown>, locale = 'en') => mountFoot(props, locale).get('[data-testid="composer-status"]');
    expect(status({}).text()).toBe('');
    expect(status({ draftState: 'saving' }).text()).toBe('Saving…');
    expect(status({ draftState: 'saved', savedTime: '12:41' }).text()).toBe('Draft saved · 12:41');
    expect(status({ draftState: 'saved', savedTime: '12:41' }, 'es').text()).toBe('Borrador guardado · 12:41');
    const failed = status({ draftState: 'failed' });
    expect([failed.text(), failed.attributes('data-state')]).toEqual(['The draft could not be saved', 'failed']);
    expect(status({ draftState: 'saved', sending: true }).text()).toBe('Sending…');
    expect(status({}).attributes('role')).toBe('status');
  });

  it('sends only when the composer is ready, and shows the message on its way', () => {
    expect(off(mountFoot({ sendable: false }), 'send')).toBe(true);
    const sending = mountFoot({ sending: true, attachable: true, assistant: true });
    expect(part(sending, 'send').find('ion-spinner').exists()).toBe(true);
    expect(['attach', 'assistant', 'discard'].map((name) => off(sending, name))).toEqual([true, true, true]);
  });

  it('names «Send» «Sending» while the message is on its way', () => {
    const named = (props: Record<string, unknown>, locale = 'en') => {
      const send = part(mountFoot(props, locale), 'send');
      return [send.attributes('aria-label'), send.attributes('title')];
    };
    expect(named({ sending: true })).toEqual(['Sending', 'Sending']);
    expect(named({ sending: true }, 'es')).toEqual(['Enviando', 'Enviando']);
    expect(named({})).toEqual(['Send', 'Send']);
  });

  it('tells «Send later» whether the message can be sent', () => {
    const later = (sendable: boolean) =>
      mountFoot({ sendable }, 'en', { later: ({ sendable: can }: { sendable: boolean }) => h('button', { 'data-testid': 'later', 'data-sendable': String(can) }) })
        .get('[data-testid="later"]')
        .attributes('data-sendable');
    expect([later(true), later(false)]).toEqual(['true', 'false']);
  });

  it('locks every button while the composer is locked', () => {
    const wrapper = mountFoot({ disabled: true, attachable: true, assistant: true });
    expect(['attach', 'assistant', 'discard'].map((name) => off(wrapper, name))).toEqual([true, true, true]);
  });

  it('puts the channel’s own tools before «Discard» and «Send later» right before «Send»', () => {
    const wrapper = mountFoot({}, 'en', {
      tools: () => h('button', { 'data-testid': 'template' }),
      later: () => h('button', { 'data-testid': 'later' }),
    });
    const order = [...wrapper.element.querySelectorAll('[data-testid]')].map((each) => each.getAttribute('data-testid'));
    expect(order).toEqual(['template', 'composer-discard', 'composer-status', 'later', 'composer-send']);
  });
});
