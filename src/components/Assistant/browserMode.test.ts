import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../sdk/errors';
import type { LiveClient } from '../../sdk/live-client';
import { assistantWith, CARD, CREATE, done, hub, LIST, pageConfig } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import { asks, heard, openPage, PROPOSE, proposeTool, says } from './__tests__/page-tools';
import { browserTurns, chosenMode, keepMode, MODE_KEY, threadFor } from './browserMode';
import { type AssistantBrowser, configureAssistant } from './config';
import { emptyThread, HISTORY_KEY, loadThread, type Thread } from './history';
import { pageReply } from './pageReply';
import type { AssistantPageTool } from './pageTools';
import { forgetAssistant, installAssistant, pageAssistant, useAssistant } from './state';
import type { BrowserTurnBody, TurnFrame } from './stream';

const CONTEXT = { instructions: 'Answer in Spanish.', index: 'customer: customer(list, create!)', operations: [{ name: 'customer.customer.create', kind: 'command' as const, risk: 'normal' }] };
const CLIENT = {} as LiveClient;
const CALL = { call_id: 'h1', name: 'hub_call_operation', arguments: '{"operation":"customer.customer.create","input":{"name":"Ana"}}' };
const CREATED = { operation: 'customer.customer.create', kind: 'command' as const, app: 'customer' };

const callTool = (run: AssistantPageTool['run'] = () => 'Done.'): AssistantPageTool => ({
  name: 'hub_call_operation', description: 'Calls one operation.', parameters: { type: 'object' }, run,
});
/** The write of a host's tool: it asks on its card and runs only with a yes. */
const writeTool = (write: () => unknown) => callTool(async (_args, _signal, call) => {
  const { accepted } = await call.confirm({ ...CARD, operation: CREATED.operation });
  if (!accepted) return pageReply({ answer: { error: { code: 'cancelled' } }, ran: { ...CREATED, outcome: 'cancelled' } });
  return pageReply({ answer: write(), ran: { ...CREATED, outcome: 'ok' } });
});

function browserHost(tools: AssistantPageTool[] = [callTool()], context: AssistantBrowser['context'] = async () => CONTEXT) {
  return { turnUrl: '/api/assistant/browser/turn', context: vi.fn(context), tools: vi.fn(() => tools) };
}

/** An assistant in the browser mode whose turns `script` answers; `server` would get those of the other mode. */
function browserAssistant(host: ReturnType<typeof browserHost>, ...script: (TurnFrame[] | Error)[]) {
  const { post, bodies } = hub(...script);
  const server = vi.fn();
  const choice = memoryStorage();
  keepMode('browser', choice);
  const storage = memoryStorage();
  const assistant = assistantWith(server, storage, memoryStorage(), { browser: browserTurns(host, { storage: choice, post: post as never }) });
  assistant.setClient(CLIENT);
  return { assistant, bodies: bodies as unknown as BrowserTurnBody[], server, storage, choice };
}

describe('what a tool of the host did on the page', () => {
  const FILLED = 'He cambiado la hora en la cita: ahora es a las 15:00. Sigue sin guardar.';
  const noticesAfter = async (...tools: AssistantPageTool['run'][]) => {
    const calls = tools.map((_, n) => ({ ...CALL, call_id: `h${n}` }));
    const { assistant } = browserAssistant(browserHost([callTool((...call) => tools.shift()!(...call))]), asks(...calls), says(FILLED));
    await assistant.ask('ponlo a las tres');
    return assistant.state.thread.bubbles.at(-1)!;
  };

  it('is a change of the turn, with no receipt, also when it only read afterwards', async () => {
    const answer = await noticesAfter(() => pageReply({ answer: { status: 'set' }, changedPage: true }), () => 'The screen.');
    expect([answer.notices, answer.executed]).toEqual([[], []]);
  });

  it('is none when it only read, or when it could not do it', async () => {
    expect((await noticesAfter(() => pageReply({ answer: 'The screen.' }))).notices).toEqual(['claimed_change']);
    expect((await noticesAfter(() => Promise.reject(new Error('No screen is open.')))).notices).toEqual(['claimed_change']);
  });
});

describe('the mode chosen on this device', () => {
  it('is the server until the person chooses the other', () => {
    const storage = memoryStorage();
    expect(chosenMode(browserHost(), storage)).toBe('server');
    keepMode('browser', storage);
    expect([storage.getItem(MODE_KEY), chosenMode(browserHost(), storage)]).toEqual(['browser', 'browser']);
    keepMode('server', storage);
    expect(chosenMode(browserHost(), storage)).toBe('server');
  });

  it('is the server for a host without the browser mode, whatever was kept, and for a value nobody knows', () => {
    const storage = memoryStorage();
    keepMode('browser', storage);
    expect(chosenMode(undefined, storage)).toBe('server');
    storage.setItem(MODE_KEY, 'other');
    expect(chosenMode(browserHost(), storage)).toBe('server');
  });

  it('is the browser’s, whatever was kept, where the host has no other (`only`)', () => {
    const storage = memoryStorage();
    expect(chosenMode({ ...browserHost(), only: true }, storage)).toBe('browser');
    keepMode('server', storage);
    expect(chosenMode({ ...browserHost(), only: true }, storage)).toBe('browser');
  });

  it('is the server when the storage refuses, without throwing', () => {
    const refuses = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } } as unknown as Storage;
    expect(() => keepMode('browser', refuses)).not.toThrow();
    expect(chosenMode(browserHost(), refuses)).toBe('server');
  });
});

describe('the mode of a conversation', () => {
  const started = (mode: Thread['mode']): Thread => ({ ...emptyThread('u1', mode), conversation: [{ role: 'user', content: 'hola' }] });

  it('is the chosen one while nothing was said, and its own from then on', () => {
    expect(threadFor(emptyThread('u1'), 'browser')).toEqual(emptyThread('u1', 'browser'));
    expect(threadFor(started('server'), 'browser')).toEqual(started('server'));
    expect(threadFor(started('browser'), 'server')).toEqual(started('browser'));
  });

  it('one of the browser mode does not go on where the host no longer has it', () => {
    expect(threadFor(started('browser'), undefined)).toEqual(emptyThread('u1'));
  });

  it('one of the server’s mode does not go on where the browser’s is the only one: a new one starts in that', () => {
    expect(threadFor(started('server'), 'browser', true)).toEqual(emptyThread('u1', 'browser'));
    expect(threadFor(started('browser'), 'browser', true)).toEqual(started('browser'));
    expect(threadFor(emptyThread('u1'), 'browser', true)).toEqual(emptyThread('u1', 'browser'));
  });
});

describe('a turn in the browser mode', () => {
  it('sends the context, the host’s tools and the page’s, what the page says and nothing of the server’s mode', async () => {
    openPage({ ...proposeTool(), now: () => ({ rows: 2 }) });
    const host = browserHost();
    const { assistant, bodies, server } = browserAssistant(host, says('Hola.'));
    await assistant.ask('Hola');
    const spec = ({ name, description, parameters }: AssistantPageTool) => ({ name, description, parameters });
    expect(bodies).toEqual([{
      messages: [{ role: 'user', content: 'Hola' }],
      instructions: CONTEXT.instructions,
      index: CONTEXT.index,
      page_tools: [spec(callTool()), spec(proposeTool())],
      page_now: { sheet_propose: { rows: 2 } },
    }]);
    expect(host.context).toHaveBeenCalledWith(CLIENT);
    expect(host.tools).toHaveBeenCalledWith(CLIENT);
    expect(server).not.toHaveBeenCalled();
    expect(assistant.state.thread.bubbles.at(-1)?.text).toBe('Hola.');
  });

  it('runs a write once the person accepts its card, and leaves its receipt', async () => {
    const write = vi.fn(() => ({ id: 'c1' }));
    const { assistant, bodies } = browserAssistant(browserHost([writeTool(write)]), asks(CALL), says('He creado la ficha de Ana.'));
    const asking = assistant.ask('Crea a Ana');
    await vi.waitFor(() => expect(assistant.state.confirm?.card.operation).toBe('customer.customer.create'));
    expect(write).not.toHaveBeenCalled();
    await assistant.decide(true);
    await asking;
    expect(write).toHaveBeenCalledTimes(1);
    expect(bodies[1].continuation).toBe('tok');
    expect(bodies[1].messages.at(-1)).toEqual({ role: 'tool', tool_call_id: 'h1', content: '{"id":"c1"}' });
    const answer = assistant.state.thread.bubbles.at(-1)!;
    expect(answer.executed).toMatchObject([{ name: 'customer.customer.create', app: 'customer', outcome: 'ok' }]);
    expect([answer.text, answer.notices, assistant.state.busy]).toEqual(['He creado la ficha de Ana.', [], false]);
  });

  it('writes nothing when the person rejects the card, and an answer that claims it is warned about', async () => {
    const write = vi.fn();
    const { assistant, bodies } = browserAssistant(browserHost([writeTool(write)]), asks(CALL), says('He creado la ficha de Ana.'));
    const asking = assistant.ask('Crea a Ana');
    await vi.waitFor(() => expect(assistant.state.confirm).not.toBeNull());
    await assistant.decide(false);
    await asking;
    expect(write).not.toHaveBeenCalled();
    expect(bodies[1].messages.at(-1)?.content).toBe('{"error":{"code":"cancelled"}}');
    const answer = assistant.state.thread.bubbles.at(-1)!;
    expect([answer.executed, answer.notices]).toMatchObject([[{ outcome: 'cancelled' }], ['claimed_change']]);
  });

  it('a host’s tool that ran no operation is no change', async () => {
    const { assistant } = browserAssistant(browserHost(), asks(CALL), says('He creado la ficha de Ana.'));
    await assistant.ask('Crea a Ana');
    expect(assistant.state.thread.bubbles.at(-1)?.notices).toEqual(['claimed_change']);
  });

  it('asks for the context once per message, the same in all its rounds', async () => {
    const host = browserHost();
    const { assistant, bodies } = browserAssistant(host, asks(CALL), says('1'), says('2'));
    await assistant.ask('uno');
    expect([host.context.mock.calls.length, bodies.map(({ index }) => index)]).toEqual([1, [CONTEXT.index, CONTEXT.index]]);
    await assistant.ask('dos');
    expect(host.context).toHaveBeenCalledTimes(2);
  });

  it('the host’s tool keeps its name when a page offers one with the same', async () => {
    const own = vi.fn(() => 'own');
    openPage({ ...callTool(() => 'page'), description: 'Of a page.' });
    const { assistant, bodies } = browserAssistant(browserHost([callTool(own)]), asks(CALL), says('Hecho.'));
    await assistant.ask('Crea a Ana');
    expect(bodies[0].page_tools?.map(({ description }) => description)).toEqual(['Calls one operation.']);
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('a call of a tool nobody offers is answered as such, not left to a server that would not', async () => {
    const { assistant, bodies } = browserAssistant(browserHost(), asks(LIST, PROPOSE), says('No puedo.'));
    await assistant.ask('lista');
    expect(heard(bodies[1].messages, 'r1')).toEqual([expect.stringContaining('assistant.unknown_tool')]);
    expect(heard(bodies[1].messages, 'p1')).toEqual([expect.stringContaining('assistant.unknown_tool')]);
  });

  it('a context the host refuses ends the turn with its code, and it can be asked again', async () => {
    const context = vi.fn<AssistantBrowser['context']>().mockRejectedValueOnce(new ApiError(403, 'base.assistant_browser_off', 'Off')).mockResolvedValue(CONTEXT);
    const { assistant } = browserAssistant(browserHost([callTool()], context), says('Hola.'));
    await assistant.ask('Hola');
    expect([assistant.state.thread.bubbles.at(-1)?.error, assistant.state.busy]).toEqual(['base.assistant_browser_off', false]);
    await assistant.retry();
    expect(assistant.state.thread.bubbles.at(-1)?.text).toBe('Hola.');
  });

  it('«Stop» does not wait for the context, and nothing is sent', async () => {
    const { assistant, bodies } = browserAssistant(browserHost([callTool()], () => new Promise(() => {})), says('Hola.'));
    const asking = assistant.ask('Hola');
    assistant.stop();
    await asking;
    expect([assistant.state.thread.bubbles.at(-1)?.stopped, bodies]).toEqual([true, []]);
  });

  it('without the client of the panel the turn fails, said as any failure', async () => {
    const host = browserHost();
    const choice = memoryStorage();
    keepMode('browser', choice);
    const assistant = assistantWith(vi.fn(), memoryStorage(), memoryStorage(), { browser: browserTurns(host, { storage: choice }) });
    await assistant.ask('Hola');
    expect(assistant.state.thread.bubbles.at(-1)?.error).toBe('assistant.unreachable');
  });
});

describe('the mode, fixed for each conversation', () => {
  it('is kept with it: after a reload it goes on in its mode, and a new one takes the chosen', async () => {
    const { assistant, storage, choice, server } = browserAssistant(browserHost(), says('Hola.'));
    await assistant.ask('Hola');
    expect(loadThread(storage, 'u1').mode).toBe('browser');
    keepMode('server', choice);
    const { post, bodies } = hub(says('Sigo.'));
    const reloaded = assistantWith(server, storage, memoryStorage(), { browser: browserTurns(browserHost(), { storage: choice, post: post as never }) });
    reloaded.setClient(CLIENT);
    await reloaded.ask('¿Sigues?');
    expect([bodies.length, server.mock.calls.length]).toEqual([1, 0]);
    reloaded.newConversation();
    expect(reloaded.state.thread.mode).toBe('server');
  });
});

describe("the tab's assistant with the browser mode", () => {
  const fetcher = vi.fn<typeof fetch>();
  const urls = () => fetcher.mock.calls.map(([url]) => url);

  beforeEach(() => {
    pageConfig();
    const kept = memoryStorage();
    keepMode('browser', kept);
    vi.stubGlobal('localStorage', kept);
    fetcher.mockReset().mockImplementation(async () =>
      new Response(`data: ${JSON.stringify(done())}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } }));
    vi.stubGlobal('fetch', fetcher);
  });
  afterEach(() => {
    forgetAssistant();
    installAssistant(undefined);
    configureAssistant(undefined);
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('posts to the route of the browser mode; the conversation of a page stays with the server', async () => {
    configureAssistant({ turnUrl: '/api/assistant/turn', browser: browserHost() });
    const assistant = useAssistant();
    assistant.setClient(CLIENT);
    assistant.forUser('u1');
    await assistant.ask('Hola');
    const page = pageAssistant('reports.notebook.1');
    page.forUser('u1');
    await page.ask('Hola');
    expect(urls()).toEqual(['/api/assistant/browser/turn', '/api/assistant/turn']);
  });

  it('where it is the only one (`only`), the panel and the conversation of a page post to it, whatever the device keeps', async () => {
    localStorage.setItem(MODE_KEY, 'server');
    configureAssistant({ turnUrl: '/api/assistant/turn', browser: { ...browserHost(), only: true } });
    const assistant = useAssistant();
    assistant.setClient(CLIENT);
    assistant.forUser('u1');
    await assistant.ask('Hola');
    const page = pageAssistant('reports.notebook.1');
    page.setClient(CLIENT);
    page.forUser('u1');
    await page.ask('Hola');
    expect(urls()).toEqual(['/api/assistant/browser/turn', '/api/assistant/browser/turn']);
    expect([assistant.state.thread.mode, page.state.thread.mode]).toEqual(['browser', 'browser']);
  });

  it('where it is the only one, the tab’s assistant is in it from the start, before it knows the person', () => {
    configureAssistant({ turnUrl: '/api/assistant/turn', browser: { ...browserHost(), only: true } });
    expect(useAssistant().state.thread.mode).toBe('browser');
  });

  it('a conversation of the server’s mode kept in the tab is not resumed where the browser’s is the only one', () => {
    const kept: Thread = { ...emptyThread('u1'), conversation: [{ role: 'user', content: 'hola' }] };
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(kept));
    configureAssistant({ turnUrl: '/api/assistant/turn', browser: { ...browserHost(), only: true } });
    const assistant = useAssistant();
    assistant.forUser('u1');
    expect([assistant.state.thread.mode, assistant.state.thread.conversation]).toEqual(['browser', []]);
  });

  it('a host that does not configure it stays as it was, whatever the device keeps', async () => {
    configureAssistant({ turnUrl: '/api/assistant/turn' });
    const assistant = useAssistant();
    assistant.setClient(CLIENT);
    assistant.forUser('u1');
    await assistant.ask('Hola');
    expect(urls()).toEqual(['/api/assistant/turn']);
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ messages: [{ role: 'user', content: 'Hola' }], setup: false });
  });

  it('a card of the server’s mode is still answered to the server', async () => {
    const { post, bodies } = hub([{ type: 'confirm', card: CARD, call: CREATE }, done({ pending: [CREATE] })], says('Hecho.'));
    const assistant = assistantWith(post);
    await assistant.ask('Crea la mesa 4');
    await assistant.decide(true);
    expect(bodies[1]).toMatchObject({ pending: [CREATE], decision: { call_id: 'c1', accepted: true } });
  });
});
