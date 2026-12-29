import { describe, expect, it } from 'vitest';

import { ApiError } from '../../sdk/errors';
import { asked, assistantWith, done, hub, LIST, CREATE } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import { type ChatMessage, HISTORY_KEY, saveThread } from './history';
import type { PendingCall } from './stream';

const QUESTION = 'Hazme un resumen de las ventas y las reservas de hoy, con la caja.';
// The three reads the model asked for in the turn the reload cut, as the panel sent them back on «Try again».
const SALES: PendingCall = { call_id: 'toolu_1', name: 'sale__sale__today', arguments: '{}' };
const BOOKINGS: PendingCall = { call_id: 'toolu_2', name: 'reservation__availability__day', arguments: '{"date":"2026-12-09"}' };
const FIND: PendingCall = { call_id: 'toolu_3', name: 'base__assistant__find_tools', arguments: '{"query":"caja"}' };
const CUT = new ApiError(200, 'assistant.cut', 'The answer broke off.');

/** The tool calls of `messages` that no tool result answers: what a provider refuses. */
function unanswered(messages: ChatMessage[]): string[] {
  const results = new Set(messages.filter((message) => message.role === 'tool').map((message) => message.tool_call_id));
  return messages.flatMap((message) => (message.tool_calls ?? []).map((call) => call.id)).filter((id) => !results.has(id));
}

describe('a turn cut after the model asked for tools', () => {
  it('«Try again» after a reload asks the question again, without the calls the cut turn left unanswered', async () => {
    const storage = memoryStorage();
    saveThread(storage, {
      user: 'u1',
      mode: 'server',
      setup: false,
      conversation: [{ role: 'user', content: QUESTION }, asked(SALES, BOOKINGS, FIND)],
      bubbles: [
        { id: 'q', role: 'user', text: QUESTION, files: [], notices: [], done: true },
        { id: 'a', role: 'assistant', text: '', files: [], notices: [], done: false, question: QUESTION },
      ],
    });
    const { post, bodies } = hub([{ type: 'text', text: 'Hoy has vendido 120 €.' }, done()]);
    const assistant = assistantWith(post, storage);
    expect(assistant.state.thread.bubbles.at(-1)!.error).toBe('assistant.cut');

    await assistant.retry();

    expect(bodies[0].messages).toEqual([{ role: 'user', content: QUESTION }]);
    expect(assistant.state.thread.bubbles.map((bubble) => [bubble.role, bubble.text, bubble.error])).toEqual([
      ['user', QUESTION, undefined],
      ['assistant', 'Hoy has vendido 120 €.', undefined],
    ]);
    expect(JSON.parse(storage.getItem(HISTORY_KEY)!).conversation).toEqual([{ role: 'user', content: QUESTION }]);
  });

  it('«Try again» after the answer broke off half-way does the same', async () => {
    const { post, bodies } = hub(
      [done({ append: [asked(SALES, BOOKINGS, FIND)], pending: [SALES, BOOKINGS, FIND], continuation: 'tok' })],
      CUT,
      [{ type: 'text', text: 'Hoy has vendido 120 €.' }, done()],
    );
    const assistant = assistantWith(post);
    await assistant.ask(QUESTION);
    expect(assistant.state.thread.bubbles.at(-1)!.error).toBe('assistant.cut');

    await assistant.retry();

    expect(bodies[2].messages).toEqual([{ role: 'user', content: QUESTION }]);
    expect(bodies[2].pending).toBeUndefined();
  });

  it('«Try again» keeps what did run before the cut, for the model not to do it again', async () => {
    const ran: ChatMessage = { role: 'tool', tool_call_id: LIST.call_id, content: '{"rows":[]}' };
    const { post, bodies } = hub(
      [done({ append: [asked(LIST)], pending: [LIST], continuation: 'tok' })],
      [done({ append: [ran, asked(CREATE)], pending: [CREATE], continuation: 'tok2' })],
      CUT,
      [{ type: 'text', text: 'Ya está.' }, done()],
    );
    const assistant = assistantWith(post);
    await assistant.ask('crea Mesa 4');

    await assistant.retry();

    expect(bodies[3].messages).toEqual([{ role: 'user', content: 'crea Mesa 4' }, asked(LIST), ran, { role: 'user', content: 'crea Mesa 4' }]);
  });

  it('a new question after the cut goes out without the calls left unanswered', async () => {
    const { post, bodies } = hub(
      [done({ append: [asked(SALES, BOOKINGS, FIND)], pending: [SALES, BOOKINGS, FIND], continuation: 'tok' })],
      CUT,
      [{ type: 'text', text: 'Hola.' }, done()],
    );
    const assistant = assistantWith(post);
    await assistant.ask(QUESTION);

    await assistant.ask('¿Y la caja?');

    expect(bodies[2].messages).toEqual([{ role: 'user', content: QUESTION }, { role: 'user', content: '¿Y la caja?' }]);
    expect(unanswered(bodies[2].messages)).toEqual([]);
  });
});
