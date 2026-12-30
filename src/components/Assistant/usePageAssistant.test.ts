import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Ref, ref } from 'vue';

import { provideSession, type SessionMe } from '../../shell/session';
import { pageConfig } from './__tests__/assistant-state';
import { EMPLOYEE, OWNER } from './__tests__/mount-assistant';
import type { LiveClient } from '../../sdk/live-client';
import { LIVE_CLIENT_KEY } from '../../sdk/live-client';
import { type AssistantBrowser, configureAssistant } from './config';
import { HISTORY_KEY } from './history';
import { type Assistant, forgetAssistant, installAssistant, useAssistant } from './state';
import { usePageAssistant } from './usePageAssistant';

const FIRST = 'reports.notebook.r1';
const SECOND = 'reports.notebook.r2';

/** The Hub's answer to a turn: `text`, said at once. */
function answer(text: string): Response {
  const frames = [
    { type: 'text', text },
    { type: 'done', append: [{ role: 'assistant', content: text }], pending: [], continuation: null },
  ];
  return new Response(frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(''), {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

/** The assistant of a page of `scope`, mounted for the person of `me`, with the page's `client` when one is given. */
function mountPage(scope: string, me: Ref<SessionMe> = ref(OWNER), client?: LiveClient): Assistant {
  let assistant: Assistant | undefined;
  mount(
    defineComponent({
      setup() {
        assistant = usePageAssistant(scope);
        return () => h('div');
      },
    }),
    { global: { plugins: [{ install: (app) => void provideSession(me, ref('live'), { app }) }], provide: client ? { [LIVE_CLIENT_KEY as symbol]: client } : {} } },
  );
  return assistant!;
}

const texts = (assistant: Assistant) => assistant.state.thread.bubbles.map((bubble) => bubble.text);
const keptThreads = () => Object.keys(sessionStorage).filter((key) => key.startsWith(HISTORY_KEY));

let fetcher: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  pageConfig();
  fetcher = vi.fn<typeof fetch>(async () => answer('Vendiste 120 €.'));
  vi.stubGlobal('fetch', fetcher);
  configureAssistant({ turnUrl: '/api/assistant/turn' });
});

afterEach(() => {
  forgetAssistant();
  installAssistant(undefined);
  configureAssistant(undefined);
  vi.unstubAllGlobals();
  sessionStorage.clear();
  document.body.innerHTML = '';
});

describe('usePageAssistant: a page with a conversation of its own', () => {
  it("keeps what is asked there to itself: another page and the tab's chat do not have it", async () => {
    const first = mountPage(FIRST);
    await first.ask('¿Cuánto vendí?');
    expect(fetcher.mock.calls[0][0]).toBe('/api/assistant/turn');
    expect(texts(first)).toEqual(['¿Cuánto vendí?', 'Vendiste 120 €.']);
    expect(texts(mountPage(SECOND))).toEqual([]);
    expect(texts(useAssistant())).toEqual([]);
  });

  it('a page opened again finds its conversation, kept in the tab under its own key', async () => {
    const first = mountPage(FIRST);
    await first.ask('¿Cuánto vendí?');
    expect(mountPage(FIRST)).toBe(first);
    expect(keptThreads()).toEqual([`${HISTORY_KEY}.${FIRST}`]);
    expect(first.state.open).toBe(false);
  });

  it('a reload brings it back', () => {
    const kept = {
      user: 'u1',
      conversation: [{ role: 'user', content: '¿Cuánto vendí?' }, { role: 'assistant', content: 'Vendiste 120 €.' }],
      bubbles: [
        { id: 'b1', role: 'user', text: '¿Cuánto vendí?', files: [], notices: [], done: true },
        { id: 'b2', role: 'assistant', text: 'Vendiste 120 €.', files: [], notices: [], done: true },
      ],
      setup: false,
    };
    sessionStorage.setItem(`${HISTORY_KEY}.${FIRST}`, JSON.stringify(kept));
    expect(texts(mountPage(FIRST))).toEqual(['¿Cuánto vendí?', 'Vendiste 120 €.']);
    expect(texts(mountPage(SECOND))).toEqual([]);
  });

  it('belongs to the person of the session: who comes in after a switch finds it empty, and the old one is gone', async () => {
    const me = ref(OWNER);
    const first = mountPage(FIRST, me);
    await first.ask('¿Cuánto vendí?');
    me.value = EMPLOYEE;
    await nextTick();
    expect(first.state.thread.user).toBe('u2');
    expect(texts(first)).toEqual([]);
    expect(keptThreads()).toEqual([]);
  });

  it('signing out forgets the conversation of every page, also the ones kept from before a reload', async () => {
    sessionStorage.setItem(`${HISTORY_KEY}.${SECOND}`, JSON.stringify({ user: 'u1', conversation: [], bubbles: [], setup: false }));
    sessionStorage.setItem('erplora.device', 'd1');
    const first = mountPage(FIRST);
    await first.ask('¿Cuánto vendí?');
    forgetAssistant();
    expect(texts(first)).toEqual([]);
    expect(first.state.thread.user).toBe('');
    expect(keptThreads()).toEqual([]);
    expect(sessionStorage.getItem('erplora.device')).toBe('d1');
  });

  it('where the browser’s mode is the only one, it asks through that mode, with the page’s client', async () => {
    const client = {} as LiveClient;
    const context = vi.fn<AssistantBrowser['context']>(async () => ({ instructions: 'Hi.', index: '', operations: [] }));
    configureAssistant({ turnUrl: '/api/assistant/turn', browser: { turnUrl: '/api/assistant/browser/turn', context, tools: () => [], only: true } });
    const page = mountPage(FIRST, ref(OWNER), client);
    await page.ask('¿Cuánto vendí?');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/assistant/browser/turn']);
    expect(context).toHaveBeenCalledWith(client);
    expect(texts(page)).toEqual(['¿Cuánto vendí?', 'Vendiste 120 €.']);
  });

  it('a host with the browser’s mode beside the server’s keeps a page’s conversation with the server', async () => {
    const context = vi.fn<AssistantBrowser['context']>();
    configureAssistant({ turnUrl: '/api/assistant/turn', browser: { turnUrl: '/api/assistant/browser/turn', context, tools: () => [] } });
    await mountPage(FIRST).ask('¿Cuánto vendí?');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/assistant/turn']);
    expect(context).not.toHaveBeenCalled();
  });
});
