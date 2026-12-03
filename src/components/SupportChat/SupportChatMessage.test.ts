import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import { componentCss, declaration } from '../__tests__/themeContrast';
import SupportChatMessage from './SupportChatMessage.vue';
import type { SupportChatAttachment, SupportChatMessage as Message } from './types';

enableAutoUnmount(afterEach);

const win = window as unknown as { __TAURI__?: unknown };
beforeEach(() => {
  delete win.__TAURI__;
});

const PHOTO: SupportChatAttachment = { id: 'p1', name: 'ticket.png', content_type: 'image/png', size: 2048 };
const VIDEO: SupportChatAttachment = { id: 'v1', name: 'screen.mp4', content_type: 'video/mp4', size: 4096 };
const INVOICE: SupportChatAttachment = { id: 'f1', name: 'invoice.pdf', content_type: 'application/pdf', size: 1536 };

function bubble(fields: Partial<Message> = {}, props: { first?: boolean; locale?: string; agentName?: string } = {}) {
  const message: Message = {
    id: 'm1',
    author: 'agent',
    author_name: 'Marta',
    text: 'Hello',
    created_at: new Date(2026, 11, 1, 18, 5).toISOString(),
    attachments: [],
    ...fields,
  };
  return mount(SupportChatMessage, {
    props: {
      message,
      first: props.first ?? true,
      agentName: props.agentName,
      attachmentUrl: (attachment: SupportChatAttachment) => `/files/${attachment.id}`,
    },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: props.locale ?? 'es' })] },
  });
}

const id = (testid: string) => `[data-testid="support-chat-${testid}"]`;

describe('SupportChatMessage', () => {
  it('the agent’s message says who writes, what and when', () => {
    const wrapper = bubble();
    expect(wrapper.attributes('data-author')).toBe('agent');
    expect(wrapper.get(id('author')).text()).toBe('Marta');
    expect(wrapper.get(id('text')).text()).toBe('Hello');
    const time = wrapper.get('time');
    expect(time.text()).toBe('18:05');
    expect(time.attributes('datetime')).toBe(new Date(2026, 11, 1, 18, 5).toISOString());
  });

  it('an agent without a name is support', () => {
    expect(bubble({ author_name: ' ' }).get(id('author')).text()).toBe('Soporte de ERPlora');
    expect(bubble({ author_name: '' }, { locale: 'en' }).get(id('author')).text()).toBe('ERPlora support');
  });

  it('an agent without a name is who the page says answers', () => {
    const wrapper = bubble({ author_name: '' }, { agentName: 'Salón Aurora' });
    expect(wrapper.get(id('author')).text()).toBe('Salón Aurora');
    expect(wrapper.get('.user-avatar').text()).toBe('SA');
  });

  // Who writes is on screen once for a row of messages, and by the side they are on; a screen reader hears it on each.
  it('the next ones of a row and the customer’s own say who writes only to a screen reader', () => {
    for (const [wrapper, who] of [
      [bubble({}, { first: false }), 'Marta'],
      [bubble({ author: 'customer', author_name: 'Ana' }), 'Tú'],
    ] as const) {
      expect(wrapper.find(id('author')).exists()).toBe(false);
      expect(wrapper.get('.support-chat-message__reader').text()).toBe(who);
    }
  });

  it('the agent’s avatar is on the first of a row; the next ones keep its place, so their bubbles line up', () => {
    const first = bubble();
    expect(first.find('.support-chat-message__avatar .user-avatar').exists()).toBe(true);
    const next = bubble({}, { first: false });
    expect(next.find('.support-chat-message__avatar').exists()).toBe(true);
    expect(next.find('.user-avatar').exists()).toBe(false);
    expect(bubble({ author: 'customer', author_name: 'Ana' }).find('.support-chat-message__avatar').exists()).toBe(false);
  });

  // Placed by the page instead, the hidden texts of a long conversation lengthen it past its box.
  it('what only a screen reader hears is placed inside its message', () => {
    const css = componentCss(join(dirname(fileURLToPath(import.meta.url)), 'SupportChatMessage.vue'));
    expect(declaration(css, '.support-chat-message__reader', 'position')).toBe('absolute');
    expect(declaration(css, '.support-chat-message', 'position')).toBe('relative');
  });

  it('keeps the lines of a text and links its web addresses, in another tab', () => {
    const wrapper = bubble({ text: 'Mira:\nhttps://erplora.com/ayuda.' });
    expect(wrapper.get(id('text')).element.textContent).toBe('Mira:\nhttps://erplora.com/ayuda.');
    const link = wrapper.get(`${id('text')} a`);
    expect(link.attributes()).toMatchObject({ href: 'https://erplora.com/ayuda', target: '_blank', rel: 'noopener noreferrer' });
  });

  it('the HTML of a text is text', () => {
    const wrapper = bubble({ text: '<img src=x onerror=alert(1)>' });
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.get(id('text')).text()).toBe('<img src=x onerror=alert(1)>');
  });

  // The installed app opens no new tab: its own command takes the address to the system browser.
  it('inside the installed app, a link goes to the system browser', async () => {
    const invoke = vi.fn(async () => null);
    win.__TAURI__ = { core: { invoke } };
    const wrapper = bubble({ text: 'https://erplora.com/ayuda' });
    await wrapper.get(`${id('text')} a`).trigger('click');
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: 'https://erplora.com/ayuda' });
  });

  it('a message with only files has no empty text', () => {
    expect(bubble({ text: '', attachments: [INVOICE] }).find(id('text')).exists()).toBe(false);
  });

  it('shows a picture that opens whole in another tab, named by its file', () => {
    const wrapper = bubble({ attachments: [PHOTO] });
    expect(wrapper.get('img').attributes()).toMatchObject({ src: '/files/p1', alt: 'ticket.png' });
    expect(wrapper.get(id('image')).attributes()).toMatchObject({ href: '/files/p1', target: '_blank', rel: 'noopener noreferrer' });
  });

  it('plays a video in its place, without loading it whole beforehand', () => {
    const video = bubble({ attachments: [VIDEO] }).get('video');
    expect(video.attributes()).toMatchObject({ src: '/files/v1', preload: 'metadata', 'aria-label': 'screen.mp4' });
    expect(video.attributes('controls')).toBeDefined();
  });

  it('any other file is its name and its size, to download', () => {
    const file = bubble({ attachments: [INVOICE] }).get(id('file'));
    expect(file.attributes()).toMatchObject({ href: '/files/f1', download: 'invoice.pdf' });
    expect(file.findAll('span').map((part) => part.text().replace(/\s/g, ' '))).toEqual(['invoice.pdf', '1,5 kB']);
  });

  it('a picture or a video that does not load is left as a file to download', async () => {
    const wrapper = bubble({ attachments: [PHOTO, VIDEO] });
    await wrapper.get('img').trigger('error');
    await wrapper.get('video').trigger('error');
    expect(wrapper.findAll(id('file')).map((file) => file.attributes('download'))).toEqual(['ticket.png', 'screen.mp4']);
    expect(wrapper.find('img, video').exists()).toBe(false);
  });

  // The installed app neither downloads a link nor opens a tab: its page takes the file from here.
  it('tells the page which file is opened, with the click it may stop', async () => {
    const wrapper = bubble({ attachments: [PHOTO, INVOICE] });
    wrapper.element.addEventListener('click', (event: Event) => event.preventDefault());
    await wrapper.get(id('image')).trigger('click');
    await wrapper.get(id('file')).trigger('click');
    const opened = wrapper.emitted('openAttachment') as [SupportChatAttachment, Event][];
    expect(opened.map(([attachment]) => attachment)).toEqual([PHOTO, INVOICE]);
    expect(opened.every(([, event]) => event.type === 'click' && event.cancelable)).toBe(true);
  });
});
