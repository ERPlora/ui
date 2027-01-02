import { afterEach, describe, expect, it, vi } from 'vitest';

import { assistantWith, done, hub, pageConfig } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import { type AssistantApproval, configureAssistant } from './config';
import { HISTORY_KEY } from './history';
import { forgetAssistant, installAssistant, useAssistant } from './state';

describe("the tab's assistant (`useAssistant`), as the host configured it", () => {
  afterEach(() => {
    installAssistant(undefined);
    configureAssistant(undefined);
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('a host that never configured it is told at once', () => {
    expect(() => useAssistant()).toThrow(/configureAssistant/);
  });

  it("posts each turn to the host's route, through the host's approval, with the host's pass", async () => {
    pageConfig();
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response('data: {"type":"text","text":"ok"}\n\ndata: {"type":"done","append":[],"pending":[],"continuation":null}\n\n', {
        headers: { 'Content-Type': 'text/event-stream' },
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    const run = vi.fn((request: () => Promise<unknown>) => request());
    configureAssistant({
      turnUrl: '/api/chat/turn',
      approval: { run: run as AssistantApproval['run'], declined: () => false },
      elevationToken: () => 'pass',
    });
    const assistant = useAssistant();
    expect(useAssistant()).toBe(assistant);
    assistant.forUser('u1');
    await assistant.ask('Hola');
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('/api/chat/turn');
    expect(new Headers(init?.headers).get('X-Elevation-Token')).toBe('pass');
    expect(run).toHaveBeenCalledTimes(1);
    expect(assistant.state.thread.bubbles.at(-1)?.text).toBe('ok');
  });

  it('gives the turn each attached image with its name when the host takes it (`imageNames`)', async () => {
    pageConfig();
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response('data: {"type":"done","append":[],"pending":[],"continuation":null}\n\n', {
        headers: { 'Content-Type': 'text/event-stream' },
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    configureAssistant({ turnUrl: '/api/assistant/turn', imageNames: true });
    const assistant = useAssistant();
    assistant.forUser('u1');
    assistant.state.files.push({ name: 'factura.png', mime: 'image/png', data: 'AA' });
    await assistant.ask('');
    const sent = JSON.parse(String(fetcher.mock.calls[0][1]?.body)) as { messages: { content: { filename?: string }[] }[] };
    expect(sent.messages.at(-1)?.content.map((part) => part.filename)).toEqual(['factura.png']);
  });

  it("takes the address of the host's own page outside the app for a known one (`outsidePages`)", async () => {
    pageConfig();
    const url = 'https://erplora.example/account';
    const frames = [{ type: 'text', text: `Cámbiala en [Mi cuenta](${url}).` }, { type: 'done', append: [], pending: [], continuation: null, sources: [] }];
    vi.stubGlobal('fetch', async () =>
      new Response(frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(''), { headers: { 'Content-Type': 'text/event-stream' } }));
    configureAssistant({ turnUrl: '/api/assistant/turn', outsidePages: () => [{ url, nameKey: 'host.screens.account' }] });
    const assistant = useAssistant();
    assistant.forUser('u1');
    await assistant.ask('Cámbiame la contraseña');
    expect(assistant.state.thread.bubbles.at(-1)).toMatchObject({ text: frames[0].text, notices: [] });
  });
});

describe('a host whose answer is the last message of the model (`lastMessageOnly`)', () => {
  afterEach(() => {
    installAssistant(undefined);
    configureAssistant(undefined);
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  const stream = (...frames: object[]) =>
    new Response(frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(''), { headers: { 'Content-Type': 'text/event-stream' } });
  const round = () => stream(
    { type: 'text', text: 'Let me check.' },
    { type: 'done', append: [{ role: 'assistant', content: 'Let me check.', tool_calls: [{ id: 'r1', type: 'function', function: { name: 'demo__item__list', arguments: '{}' } }] }], pending: [{ call_id: 'r1', name: 'demo__item__list', arguments: '{}' }], continuation: 'tok' },
  );
  const answer = () => stream({ type: 'text', text: 'Tienes 3.' }, { type: 'done', append: [{ role: 'assistant', content: 'Tienes 3.' }], pending: [], continuation: null });

  it.each([
    [true, 'Tienes 3.'],
    [undefined, 'Let me check.\n\nTienes 3.'],
  ])('gives its turns the option as configured (%s)', async (lastMessageOnly, painted) => {
    pageConfig();
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(round()).mockResolvedValueOnce(answer());
    vi.stubGlobal('fetch', fetcher);
    configureAssistant({ turnUrl: '/api/assistant/turn', lastMessageOnly });
    const assistant = useAssistant();
    assistant.forUser('u1');
    await assistant.ask('¿Cuántas?');
    expect(assistant.state.thread.bubbles.at(-1)?.text).toBe(painted);
  });
});

describe('signing out (`forgetAssistant`)', () => {
  afterEach(() => {
    installAssistant(undefined);
    sessionStorage.clear();
  });

  it("forgets the tab's conversation, even when the panel was never opened", () => {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify({ user: 'u1', bubbles: [], conversation: [] }));
    forgetAssistant();
    expect(sessionStorage.getItem(HISTORY_KEY)).toBeNull();
  });

  it("empties the tab's assistant and its stored conversation", async () => {
    const storage = memoryStorage();
    const { post } = hub([{ type: 'text', text: 'Hola.' }, done({ append: [{ role: 'assistant', content: 'Hola.' }] })]);
    const assistant = assistantWith(post, storage);
    installAssistant(assistant);
    await assistant.ask('Hola');
    expect(storage.getItem(HISTORY_KEY)).not.toBeNull();
    forgetAssistant();
    expect(assistant.state.thread.bubbles).toEqual([]);
    expect(assistant.state.thread.user).toBe('');
    expect(storage.getItem(HISTORY_KEY)).toBeNull();
  });
});
