import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as root from '../../index';
import { createShellI18n } from '../../shell/i18n';
import { unnamedButtons, unnamedIcons } from '../../testing';
import * as components from '../index';
import en from './locales/en.json';
import es from './locales/es.json';
import SupportChat from './SupportChat.vue';
import type { SupportChatMessage } from './types';

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 2, 12, 0) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Props = InstanceType<typeof SupportChat>['$props'];

function chat(props: Partial<Props> = {}, locale = 'es') {
  return mount(SupportChat, {
    props: {
      messages: [],
      loading: false,
      failed: false,
      hasMore: false,
      supportEmail: 'help@erplora.test',
      attachmentUrl: (attachment) => `/files/${attachment.id}`,
      send: async () => undefined,
      ...props,
    },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
}

const id = (testid: string) => `[data-testid="support-chat-${testid}"]`;

function message(key: string, day: number, author: 'customer' | 'agent' = 'customer'): SupportChatMessage {
  const created_at = new Date(2026, 11, day, 10, 5).toISOString();
  return { id: key, author, author_name: author === 'agent' ? 'Marta' : 'Ana', text: `text ${key}`, created_at, attachments: [] };
}

const MESSAGES = [message('a', 1), message('b', 1, 'agent'), message('c', 1, 'agent'), message('d', 2)];

describe('SupportChat', () => {
  it('is exported from the package and from @erplora/ui/components', () => {
    expect(components.SupportChat).toBe(SupportChat);
    expect((root as Record<string, unknown>).SupportChat).toBe(SupportChat);
  });

  it('the box writes in what the page keeps, and shows what the page kept', async () => {
    const writing = { text: 'Hola', files: [], sending: false };
    const wrapper = chat({ writing });
    const box = wrapper.get(id('input')).element as HTMLElement & { value: string };
    expect(box.value).toBe('Hola');
    box.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hola, Ana' } }));
    await flushPromises();
    expect(writing.text).toBe('Hola, Ana');
  });

  it('says the same in English and in Spanish', () => {
    expect(Object.keys(es.supportChat)).toEqual(Object.keys(en.supportChat));
  });

  it('paints the conversation by days, with who writes once per row of messages', () => {
    const wrapper = chat({ messages: MESSAGES });
    expect(wrapper.findAll(id('day')).map((day) => day.text())).toEqual(['Ayer', 'Hoy']);
    expect(wrapper.findAll(id('message')).map((item) => item.attributes('data-author'))).toEqual(['customer', 'agent', 'agent', 'customer']);
    expect(wrapper.findAll(id('author')).map((name) => name.text())).toEqual(['Marta']);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    expect(unnamedIcons(wrapper.element)).toEqual([]);
  });

  it('on the clock of the zone it is given, the days and the hours are that clock\'s; without one, the device\'s', async () => {
    vi.setSystemTime(new Date('2026-12-25T10:00:00Z'));
    const sent = ['2026-12-24T22:30:00Z', '2026-12-24T23:30:00Z'].map((created_at, at) => ({ ...message(`m${at}`, 1), created_at }));
    const wrapper = chat({ messages: sent, timeZone: 'America/Los_Angeles' });
    const said = () => ({ days: wrapper.findAll(id('day')).map((day) => day.text()), hours: wrapper.findAll('time').map((time) => time.text()) });
    expect(said()).toEqual({ days: ['Ayer'], hours: ['14:30', '15:30'] });
    await wrapper.setProps({ timeZone: 'Europe/Madrid' });
    expect(said()).toEqual({ days: ['Ayer', 'Hoy'], hours: ['23:30', '0:30'] });
    await wrapper.setProps({ timeZone: undefined });
    const device = new Date(sent[1].created_at);
    expect(said().hours[1]).toBe(`${device.getHours()}:${String(device.getMinutes()).padStart(2, '0')}`);
  });

  it('is a log that tells what arrives and is read with the keyboard', async () => {
    const wrapper = chat({ messages: MESSAGES }, 'en');
    const log = wrapper.get('[role="log"]');
    expect(log.attributes()).toMatchObject({ 'aria-live': 'polite', 'aria-label': 'Conversation with support', tabindex: '0', 'aria-busy': 'false' });
    // Earlier messages on their way: what they add is not news.
    await wrapper.setProps({ loading: true });
    expect(wrapper.get('[role="log"]').attributes('aria-busy')).toBe('true');
  });

  it('while the first messages load, says so and does not say there are none', () => {
    const wrapper = chat({ loading: true });
    expect(wrapper.get(id('loading')).attributes('role')).toBe('status');
    expect(wrapper.get(id('loading')).text()).toBe('Cargando la conversación…');
    expect(wrapper.find(id('empty')).exists()).toBe(false);
    expect(wrapper.find('[role="log"]').exists()).toBe(false);
  });

  it('with nothing written yet, invites to write', () => {
    const wrapper = chat();
    expect(wrapper.get(id('empty')).text()).toContain('¿En qué podemos ayudarte?');
    expect(wrapper.get(id('empty')).text()).toContain('Escríbenos aquí. Te contestará una persona, en este chat y por correo.');
    expect(wrapper.find(id('input')).exists()).toBe(true);
  });

  // The same window is a business's chat with its customers: the page gives the words that belong to support.
  it('speaks with the words the page gives for the conversation, the empty state and who answers', async () => {
    const agentWithoutName = { ...message('b', 2, 'agent'), author_name: '' };
    const wrapper = chat({ label: 'Conversación con Salón Aurora', agentName: 'Salón Aurora', messages: [agentWithoutName] });
    expect(wrapper.get('[role="log"]').attributes('aria-label')).toBe('Conversación con Salón Aurora');
    expect(wrapper.get(id('author')).text()).toBe('Salón Aurora');
    await wrapper.setProps({ messages: [], emptyHeading: '¿Qué necesitas?', emptyMessage: '' });
    const empty = wrapper.get(id('empty'));
    expect(empty.text()).toBe('¿Qué necesitas?');
    expect(empty.find('.message').exists()).toBe(false);
  });

  // The team of a business answers its customers from the same window, seen from the other side.
  it('seen by the team that answers, its messages are its own and the customer’s say who writes', () => {
    const nameless = { ...message('a', 1), author_name: '' };
    const messages = [nameless, message('b', 1, 'agent'), message('c', 1, 'agent'), message('d', 2)];
    const wrapper = chat({ side: 'agent', customerName: 'ana@example.com', messages });
    const onTheLeft = wrapper.findAll(id('message')).map((item) => item.classes().includes('support-chat-message--agent'));
    expect(onTheLeft).toEqual([true, false, false, true]);
    expect(wrapper.findAll(id('author')).map((name) => name.text())).toEqual(['ana@example.com', 'Marta', 'Ana']);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
  });

  it('a conversation that does not load says so, offers to try again and the address of support, and one can still write', async () => {
    const wrapper = chat({ failed: true });
    expect(wrapper.find(id('empty')).exists()).toBe(false);
    const notice = wrapper.get(id('failed'));
    expect(notice.text()).toContain('No se ha podido cargar la conversación.');
    expect(notice.text()).toContain('Si sigue fallando, escríbenos a help@erplora.test.');
    await wrapper.get(id('retry')).trigger('click');
    expect(wrapper.emitted('retry')).toHaveLength(1);
    expect(wrapper.find(id('input')).exists()).toBe(true);
  });

  it('trying again shows that it loads, not the failure', () => {
    const wrapper = chat({ failed: true, loading: true });
    expect(wrapper.find(id('loading')).exists()).toBe(true);
    expect(wrapper.find(id('failed')).exists()).toBe(false);
  });

  it('a failure with messages on screen keeps them, with the notice above until it is tried again', async () => {
    const wrapper = chat({ failed: true, messages: MESSAGES, supportEmail: '' });
    expect(wrapper.findAll(id('message'))).toHaveLength(4);
    expect(wrapper.get(id('failed')).text()).not.toContain('escríbenos');
    await wrapper.setProps({ loading: true });
    expect(wrapper.findAll(id('message'))).toHaveLength(4);
    expect(wrapper.find(id('failed')).exists()).toBe(false);
  });

  it('asks for the earlier messages when there are, once at a time', async () => {
    const wrapper = chat({ messages: MESSAGES });
    expect(wrapper.find(id('earlier')).exists()).toBe(false);
    await wrapper.setProps({ hasMore: true });
    await wrapper.get(id('earlier')).trigger('click');
    expect(wrapper.emitted('loadMore')).toHaveLength(1);
    await wrapper.setProps({ loading: true });
    expect((wrapper.get(id('earlier')).element as HTMLButtonElement).disabled).toBe(true);
  });

  it('hands the file that is opened to the page', async () => {
    const attachment = { id: 'f1', name: 'invoice.pdf', content_type: 'application/pdf', size: 10 };
    const wrapper = chat({ messages: [{ ...message('a', 1), attachments: [attachment] }] });
    wrapper.element.addEventListener('click', (event: Event) => event.preventDefault());
    await wrapper.get(id('file')).trigger('click');
    expect((wrapper.emitted('openAttachment') as unknown[][])[0]).toEqual([attachment, expect.any(Event)]);
  });

  it('what is sent goes to the page, and the conversation shows its end', async () => {
    const send = vi.fn(async () => undefined);
    const wrapper = chat({ messages: MESSAGES, send });
    await flushPromises();
    const log = wrapper.get('[role="log"]').element;
    Object.defineProperty(log, 'scrollHeight', { value: 900, configurable: true });
    for (const top of [500, 100]) {
      log.scrollTop = top;
      log.dispatchEvent(new Event('scroll'));
    }
    wrapper.get(id('input')).element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hola' } }));
    await flushPromises();
    await wrapper.get(id('send')).trigger('click');
    await flushPromises();
    expect(send).toHaveBeenCalledWith({ text: 'Hola', attachments: [] });
    expect(log.scrollTop).toBe(900);
  });

  it('what the page asks for with the message goes above the box, also before anything is written', () => {
    const wrapper = mount(SupportChat, {
      props: { messages: [], attachmentUrl: () => '', send: async () => undefined },
      slots: { fields: '<label data-testid="page-email">Email</label>' },
      attachTo: document.body,
      global: { plugins: [createShellI18n({ locale: 'es' })] },
    });
    const field = wrapper.get('[data-testid="page-email"]').element;
    expect(wrapper.find(id('empty')).exists()).toBe(true);
    expect(field.compareDocumentPosition(wrapper.get(id('input')).element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(wrapper.get('.support-chat-composer').element.contains(field)).toBe(true);
  });

  it('while the page does not let it send, nothing leaves, and what is written and attached waits to be sent', async () => {
    const send = vi.fn(async () => undefined);
    const wrapper = chat({ send, canSend: false });
    const input = wrapper.get(id('input')).element;
    input.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hola' } }));
    const picker = wrapper.get(id('attach-input'));
    Object.defineProperty(picker.element, 'files', { value: [new File(['hola'], 'a.pdf', { type: 'application/pdf' })] });
    await picker.trigger('change');
    await flushPromises();
    const button = wrapper.get(id('send'));
    expect([(button.element as HTMLButtonElement).disabled, button.attributes('disabled')]).toEqual([true, '']);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await button.trigger('click');
    await flushPromises();
    expect(send).not.toHaveBeenCalled();
    expect(wrapper.findAll(id('draft-file'))).toHaveLength(1);

    await wrapper.setProps({ canSend: true });
    expect((button.element as HTMLButtonElement).disabled).toBe(false);
    await button.trigger('click');
    await flushPromises();
    expect(send).toHaveBeenCalledWith({
      text: 'Hola',
      attachments: [{ name: 'a.pdf', content_type: 'application/pdf', data: btoa('hola') }],
    });
  });

  it('what is being written survives the conversation arriving', async () => {
    const wrapper = chat({ loading: true });
    wrapper.get(id('input')).element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hola' } }));
    await wrapper.setProps({ loading: false, messages: MESSAGES });
    expect((wrapper.get(id('input')).element as HTMLTextAreaElement).value).toBe('Hola');
  });
});
