import { vi } from 'vitest';

import type { AssistantCard } from '../card';
import { type AssistantDeps, createAssistant } from '../state';
import type { PendingCall, TurnBody, TurnFrame, TurnOptions } from '../stream';
import { memoryStorage } from './mount-assistant';

export const CREATE: PendingCall = { call_id: 'c1', name: 'demo__item__create', arguments: '{"name":"Mesa 4"}' };
export const LIST: PendingCall = { call_id: 'r1', name: 'demo__item__list', arguments: '{}' };
export const CARD: AssistantCard = {
  operation: 'demo.item.create', app: 'demo', app_name: 'Demo', action: 'create', risk: 'normal',
  fields: [{ name: 'name', label: 'Name', kind: 'text', value: 'Mesa 4' }], count: null, confirm_word: '', blocked: false,
};

export function asked(...calls: PendingCall[]) {
  return {
    role: 'assistant' as const,
    content: '',
    tool_calls: calls.map((c) => ({ id: c.call_id, type: 'function' as const, function: { name: c.name, arguments: c.arguments } })),
  };
}
export const done = (fields: Partial<Extract<TurnFrame, { type: 'done' }>> = {}): TurnFrame => ({
  type: 'done', append: [], pending: [], continuation: null, ...fields,
});

/** What ran of the read `LIST`, as the round after it says it. */
export const LIST_RAN: TurnFrame = { type: 'executed', call_id: 'r1', name: 'demo.item.list', app: 'demo', kind: 'query', outcome: 'ok', code: '' };
/** The round after the read `LIST` ran: what ran, then `text`, the model's answer, with the empty rows the read gave. */
export const afterList = (text: string): TurnFrame[] => [
  LIST_RAN,
  { type: 'text', text },
  done({ append: [{ role: 'tool', tool_call_id: 'r1', content: '{"rows":[]}' }, { role: 'assistant', content: text }] }),
];
/** The «Cancel» the person gave the card of `CREATE`, as the round after it says it. */
export const CREATE_CANCELLED: TurnFrame = { type: 'executed', call_id: 'c1', name: 'demo.item.create', app: 'demo', kind: 'command', outcome: 'cancelled', code: '' };

/** The round that stops on the card of `CREATE`, the only write the model asked for. */
export const onCard = (): TurnFrame[] => [{ type: 'confirm', card: CARD, call: CREATE }, done({ append: [asked(CREATE)], pending: [CREATE] })];

/** A Hub that answers each POST with the frames of `script`, in order; it records each body. */
export function hub(...script: (TurnFrame[] | Error)[]) {
  const bodies: TurnBody[] = [];
  const post = vi.fn(async (body: TurnBody, options: TurnOptions) => {
    bodies.push(JSON.parse(JSON.stringify(body)) as TurnBody);
    const next = script.shift();
    if (!next) throw new Error('nothing scripted');
    if (next instanceof Error) throw next;
    for (const frame of next) options.onFrame(frame);
  });
  return { post, bodies };
}

export function assistantWith(post: AssistantDeps['post'], storage = memoryStorage(), openStorage = memoryStorage(), host: Partial<AssistantDeps> = {}) {
  const assistant = createAssistant({ ...host, post, storage, openStorage, id: (() => { let n = 0; return () => `b${++n}`; })() });
  assistant.forUser('u1');
  assistant.setScreenCheck((path) => path === '/settings');
  return assistant;
}

/** The page's own configuration, as the host renders it: the turn's headers read it. */
export function pageConfig(): void {
  const config = document.createElement('script');
  config.id = 'spa-config';
  config.type = 'application/json';
  config.textContent = JSON.stringify({ csrfCookieName: 'csrftoken', csrfHeader: 'X-CSRFToken', liveUrl: '/api/live', apiBase: '/api', lang: 'es', deviceIdStorageKey: 'erplora.device' });
  document.body.append(config);
}
