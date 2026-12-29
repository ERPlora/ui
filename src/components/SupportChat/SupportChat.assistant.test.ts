// The assistant beside the team's box: its button, the text it wrote marked with «Undo» and what is new highlighted, and
// the page sending what the box holds as its own button does.
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { ApiError } from '../../sdk/errors';
import { createShellI18n } from '../../shell/i18n';
import SupportChat from './SupportChat.vue';
import type { SupportChatAssistant, SupportChatDraft, SupportChatWriting } from './types';

enableAutoUnmount(afterEach);

type Send = (draft: SupportChatDraft) => Promise<unknown>;

function chat({ assistant, send = async () => undefined, text = '', canSend = true }: { assistant?: SupportChatAssistant; send?: Send; text?: string; canSend?: boolean } = {}) {
  const writing = reactive<SupportChatWriting>({ text, files: [], sending: false });
  const wrapper = mount(SupportChat, {
    props: { messages: [], attachmentUrl: () => '', send, writing, canSend, assistant },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'es' })] },
  });
  return { wrapper, writing };
}

const id = (testid: string) => `[data-testid="support-chat-${testid}"]`;

describe('SupportChat beside the assistant', () => {
  it('has nothing of it unless the page offers it', () => {
    const { wrapper } = chat({ text: 'Hola' });
    for (const part of ['assistant', 'assistant-draft', 'changed']) expect(wrapper.find(id(part)).exists()).toBe(false);
  });

  it('asks the page for it from a button named by its label alone', async () => {
    const { wrapper } = chat({ assistant: { marked: false, changed: null } });
    const button = wrapper.get(id('assistant'));
    expect([button.attributes('aria-label'), button.attributes('title'), button.text()]).toEqual(['Redactar con el asistente', 'Redactar con el asistente', '']);
    await button.trigger('click');
    expect(wrapper.emitted('assist')).toHaveLength(1);
    expect(wrapper.find(id('assistant-draft')).exists()).toBe(false);
  });

  it('marks its text, highlights what is new and takes it back', async () => {
    const { wrapper } = chat({ text: 'Hola Raúl', assistant: { marked: true, changed: { start: 5, end: 9 } } });
    expect(wrapper.get(id('assistant-draft')).text()).toContain('Borrador del asistente');
    expect(wrapper.get(`${id('changed')} mark`).text()).toBe('Raúl');
    await wrapper.get(id('undo-assistant')).trigger('click');
    expect(wrapper.emitted('undoAssistant')).toHaveLength(1);
  });

  it('sends for the page what the box holds, as its button, and says it was sent', async () => {
    const send = vi.fn<Send>(async () => undefined);
    const { wrapper, writing } = chat({ send, text: ' Abrimos a las 9 ' });
    expect(await wrapper.vm.submit()).toEqual({ sent: true, why: '' });
    expect(send).toHaveBeenCalledExactlyOnceWith({ text: 'Abrimos a las 9', attachments: [] });
    expect(writing.text).toBe('');
  });

  it('says why it was not sent, with the text kept and the reason over the box', async () => {
    const refused = async () => {
      throw new ApiError(409, 'chat.reply_limit', 'Ya van 3 seguidos.');
    };
    const { wrapper, writing } = chat({ send: refused, text: 'Hola' });
    expect(await wrapper.vm.submit()).toEqual({ sent: false, why: 'Ya van 3 seguidos.' });
    await flushPromises();
    expect(writing.text).toBe('Hola');
    expect(wrapper.get(id('send-failed')).text()).toBe('Ya van 3 seguidos.');
  });

  it('sends nothing while its button is off: nothing written, held by the page, or on its way', async () => {
    const send = vi.fn<Send>(async () => undefined);
    expect(await chat({ send }).wrapper.vm.submit()).toEqual({ sent: false, why: '' });
    expect(await chat({ send, text: 'Hola', canSend: false }).wrapper.vm.submit()).toEqual({ sent: false, why: '' });
    const { wrapper, writing } = chat({ send, text: 'Hola' });
    writing.sending = true;
    expect(await wrapper.vm.submit()).toEqual({ sent: false, why: '' });
    expect(send).not.toHaveBeenCalled();
  });
});
