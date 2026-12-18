import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { unnamedButtons } from '../../testing';
import FilePicker from '../FilePicker/FilePicker.vue';
import MessageComposer from './MessageComposer.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

type Box = HTMLElement & { value?: string; name?: string; placeholder?: string; maxlength?: number; readonly?: boolean };

function composer(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  const wrapper = mount(MessageComposer, {
    props: {
      modelValue: '',
      'onUpdate:modelValue': (text: string) => wrapper.setProps({ modelValue: text }),
      testid: 'chat',
      name: 'chat-message',
      label: 'Write a message…',
      maxlength: 100,
      attachLabel: 'Attach files',
      sendLabel: 'Send',
      canSend: true,
      ...props,
    },
    slots,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
  return wrapper;
}

/** Ionic Vue sets `disabled` as the element's property until Ionic draws it. */
const disabled = (button: { element: Element }) => (button.element as HTMLButtonElement).disabled;
const part = (wrapper: ReturnType<typeof composer>, name: string) => wrapper.get(`[data-testid="chat-${name}"]`);

function enter(wrapper: ReturnType<typeof composer>, fields: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...fields });
  part(wrapper, 'input').element.dispatchEvent(event);
  return event;
}

describe('MessageComposer', () => {
  it('the box has a stable name, its placeholder as its accessible name and its limit, and gives back what is written', async () => {
    const wrapper = composer();
    const box = part(wrapper, 'input').element as Box;
    expect([box.name, box.placeholder, box.maxlength]).toEqual(['chat-message', 'Write a message…', 100]);
    // Only an on-screen keyboard draws this hint, and there Enter is a new line.
    expect((box as Box & { enterkeyhint?: string }).enterkeyhint).toBe('enter');
    box.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hello' } }));
    expect(wrapper.emitted('update:modelValue')).toEqual([['Hello']]);
  });

  it('attach and send show only their icon, with their label as name and title', () => {
    const wrapper = composer();
    for (const [name, label] of [['attach', 'Attach files'], ['send', 'Send']]) {
      const button = part(wrapper, name);
      expect(button.text()).toBe('');
      expect([button.attributes('aria-label'), button.attributes('title')]).toEqual([label, label]);
    }
    expect(unnamedButtons(wrapper.element)).toEqual([]);
  });

  it('Enter and the button send; Shift+Enter is a new line', async () => {
    const wrapper = composer();
    expect(disabled(part(wrapper, 'send'))).toBe(false);
    expect(enter(wrapper, { shiftKey: true }).defaultPrevented).toBe(false);
    expect(wrapper.emitted('send')).toBeUndefined();
    expect(enter(wrapper).defaultPrevented).toBe(true);
    await part(wrapper, 'send').trigger('click');
    expect(wrapper.emitted('send')).toHaveLength(2);
  });

  it('with nothing to send, Enter adds no line either and the button waits', () => {
    const wrapper = composer({ canSend: false });
    expect(enter(wrapper).defaultPrevented).toBe(true);
    expect(wrapper.emitted('send')).toBeUndefined();
    expect(disabled(part(wrapper, 'send'))).toBe(true);
  });

  it('attaches with the file picker, several files at once, titled by the attach label', () => {
    const picker = composer({ accept: 'image/png' }).findComponent(FilePicker);
    expect(picker.exists() && [picker.props('title'), picker.props('accept'), picker.props('multiple')]).toEqual(['Attach files', 'image/png', true]);
  });

  it('gives the files chosen, and the same one can be chosen again', async () => {
    const wrapper = composer({ accept: 'image/png' });
    const picker = part(wrapper, 'attach-input').element as HTMLInputElement;
    expect([picker.accept, picker.multiple]).toEqual(['image/png', true]);
    const click = vi.spyOn(picker, 'click').mockImplementation(() => undefined);
    await part(wrapper, 'attach').trigger('click');
    expect(click).toHaveBeenCalledOnce();

    const file = new File(['x'], 'photo.png', { type: 'image/png' });
    Object.defineProperty(picker, 'files', { value: [file], configurable: true });
    const cleared = vi.spyOn(picker, 'value', 'set');
    await part(wrapper, 'attach-input').trigger('change');
    expect(wrapper.emitted('files')).toEqual([[[file]]]);
    expect(cleared).toHaveBeenCalledWith('');
  });

  it('a picker closed without a file gives nothing', async () => {
    const wrapper = composer();
    Object.defineProperty(part(wrapper, 'attach-input').element, 'files', { value: [], configurable: true });
    await part(wrapper, 'attach-input').trigger('change');
    expect(wrapper.emitted('files')).toBeUndefined();
  });

  it('while it sends, the box keeps its text without taking more, nothing is attached and a second send waits', () => {
    const wrapper = composer({ modelValue: 'Hello', sending: true });
    expect((part(wrapper, 'input').element as Box).readonly).toBe(true);
    expect(disabled(part(wrapper, 'attach'))).toBe(true);
    expect(disabled(part(wrapper, 'send'))).toBe(true);
    expect(part(wrapper, 'send').find('ion-spinner').exists()).toBe(true);
    enter(wrapper);
    expect(wrapper.emitted('send')).toBeUndefined();
  });

  it('takes what goes above the box, more tools beside «Attach» and another button instead of «Send»', () => {
    const wrapper = composer(
      {},
      { above: () => h('p', 'A notice'), tools: () => h('button', 'Dictate'), send: () => h('button', 'Stop') },
    );
    expect(wrapper.text()).toContain('A notice');
    expect(wrapper.text()).toContain('Dictate');
    expect(wrapper.text()).toContain('Stop');
    expect(wrapper.find('[data-testid="chat-send"]').exists()).toBe(false);
  });

  it('gives the box the cursor when asked', async () => {
    const wrapper = composer();
    const setFocus = vi.fn(async () => undefined);
    Object.assign(part(wrapper, 'input').element, { setFocus });
    await (wrapper.vm as unknown as { focus: () => Promise<void> }).focus();
    expect(setFocus).toHaveBeenCalledOnce();
  });

  // On a touch screen Ionic shows a copy of the box while its keyboard opens: focused before it is emptied, the copy
  // keeps on screen for a second the message that was just sent.
  it('takes the cursor once it shows the text it was given', async () => {
    const wrapper = composer({ modelValue: 'Hello' });
    const box = part(wrapper, 'input').element as Box;
    const shown: unknown[] = [];
    Object.assign(box, { setFocus: async () => void shown.push(box.value) });
    void wrapper.setProps({ modelValue: '' });
    await (wrapper.vm as unknown as { focus: () => Promise<void> }).focus();
    expect(shown).toEqual(['']);
  });
});
