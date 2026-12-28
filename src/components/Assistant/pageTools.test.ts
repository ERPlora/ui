import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../sdk/errors';
import { asked, assistantWith, CARD, CREATE, done, hub, LIST } from './__tests__/assistant-state';
import { asks, heard, openPage, PROPOSE, proposeTool, says, turnWith, working } from './__tests__/page-tools';
import type { AssistantPageTool } from './pageTools';
import type { PendingCall } from './stream';

const SPEC = {
  name: 'sheet_propose',
  description: 'Proposes a row on the open sheet.',
  parameters: { type: 'object', properties: { hours: { type: 'number' } } },
};

describe('what a turn carries of the open page', () => {
  it('is nothing when no page offers a tool: the same body as ever', async () => {
    const { post, bodies } = hub(says('Hola.'));
    await assistantWith(post).ask('Hola');
    expect(bodies).toEqual([{ messages: [{ role: 'user', content: 'Hola' }], setup: false }]);
  });

  it('is each tool by its name, its description and its schema', async () => {
    const { bodies } = await turnWith(proposeTool(), says('Hola.'));
    expect(bodies[0].page_tools).toEqual([SPEC]);
  });

  it('is nothing else the page keeps on its tool', async () => {
    const tool = { ...proposeTool(), label: 'Proponer', rows: [4] };
    const { bodies } = await turnWith(tool, says('Hola.'));
    expect(bodies[0].page_tools).toEqual([SPEC]);
  });

  it('is what the page offers when each round goes out', async () => {
    const page = openPage(proposeTool());
    const { post, bodies } = hub(asks(LIST), says('Hola.'));
    const assistant = assistantWith(async (body, options) => {
      await post(body, options);
      page.change({ ...proposeTool(), name: 'sheet_read' });
    });
    await assistant.ask('Hola');
    expect(bodies.map((body) => body.page_tools?.map((tool) => tool.name))).toEqual([['sheet_propose'], ['sheet_read']]);
  });

  it('is nothing of a page already closed', async () => {
    openPage(proposeTool()).close();
    const { post, bodies } = hub(says('Hola.'));
    await assistantWith(post).ask('Hola');
    expect(bodies[0]).not.toHaveProperty('page_tools');
  });

  it('is one tool a name: the page opened last offers it', async () => {
    const under = openPage(proposeTool(vi.fn()));
    const run = vi.fn<AssistantPageTool['run']>(() => 'Proposed.');
    const { bodies } = await turnWith({ ...proposeTool(run), description: 'On top.' }, asks(PROPOSE), says('Hecho.'));
    expect(bodies[0].page_tools?.map((tool) => tool.description)).toEqual(['On top.']);
    expect(run).toHaveBeenCalledTimes(1);
    under.close();
  });
});

describe('what a page says of itself with the message of the person', () => {
  /** A page whose tool proposes on it, and that says what `waits` there. */
  function sheet(waits: string[]) {
    const run = vi.fn<AssistantPageTool['run']>(() => void waits.push('Paint'));
    return openPage({ ...proposeTool(run), now: () => ({ waits }) });
  }

  it('is as it was when they sent it, in every round of the turn: what the turn does there is not told as already there', async () => {
    const waits = ['Walls'];
    sheet(waits);
    const { post, bodies } = hub(asks(PROPOSE), says('Hecho.'), says('Dos.'));
    const assistant = assistantWith(post);
    await assistant.ask('añade pintura');
    waits.shift();
    await assistant.ask('¿qué queda?');
    expect(bodies.map((body) => body.page_now)).toEqual([
      { sheet_propose: { waits: ['Walls'] } },
      { sheet_propose: { waits: ['Walls'] } },
      { sheet_propose: { waits: ['Paint'] } },
    ]);
  });

  it('is never kept in the conversation nor painted in the panel, and no tool carries it', async () => {
    sheet(['Walls']);
    const { post, bodies } = hub(says('Hola.'));
    const assistant = assistantWith(post);
    await assistant.ask('Hola');
    expect(JSON.stringify(assistant.state.thread)).not.toContain('Walls');
    expect(JSON.stringify([bodies[0].messages, bodies[0].page_tools])).not.toContain('Walls');
    expect(bodies[0].page_tools).toEqual([SPEC]);
  });

  it('is read again when the person asks the last question again', async () => {
    const waits = ['Walls'];
    sheet(waits);
    const { post, bodies } = hub([{ type: 'error', code: 'assistant.unavailable' }], says('Nada.'));
    const assistant = assistantWith(post);
    await assistant.ask('¿qué queda?');
    waits.shift();
    await assistant.retry();
    expect(bodies.map((body) => body.page_now)).toEqual([{ sheet_propose: { waits: ['Walls'] } }, { sheet_propose: { waits: [] } }]);
  });

  it('is nothing for a page that says nothing of itself', async () => {
    const { bodies } = await turnWith(proposeTool(), says('Hola.'));
    expect(bodies[0]).not.toHaveProperty('page_now');
  });
});

describe("the model asks for a page's tool", () => {
  it('the page does it with the arguments, and the model goes on with what it answered', async () => {
    const run = vi.fn<AssistantPageTool['run']>(async () => ({ added: 'Formación', subtotal: 18000 }));
    const { assistant, bodies, answer } = await turnWith(proposeTool(run), asks(PROPOSE), says('Lo propongo en la hoja.'));
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][0]).toEqual({ hours: 4 });
    expect(bodies[1].messages.slice(1)).toEqual([
      asked(PROPOSE),
      { role: 'tool', tool_call_id: 'p1', content: '{"added":"Formación","subtotal":18000}' },
    ]);
    expect(bodies[1].continuation).toBe('tok');
    expect(bodies[1]).not.toHaveProperty('pending');
    expect(answer).toMatchObject({ text: 'Lo propongo en la hoja.', done: true });
    expect(assistant.state.busy).toBe(false);
  });

  it('the page hears which call it answers and the continuation of the round that asked for it', async () => {
    const run = vi.fn<AssistantPageTool['run']>(() => 'Proposed.');
    const second: PendingCall = { ...PROPOSE, call_id: 'p2' };
    await turnWith(proposeTool(run), asks(PROPOSE, second), says('Hecho.'));
    expect(run.mock.calls.map((call) => call[2])).toEqual([
      { call_id: 'p1', continuation: 'tok' },
      { call_id: 'p2', continuation: 'tok' },
    ]);
  });

  it('a round that brought no continuation tells the page none', async () => {
    const run = vi.fn<AssistantPageTool['run']>(() => 'Proposed.');
    await turnWith(proposeTool(run), [done({ append: [asked(PROPOSE)], pending: [PROPOSE], continuation: null })], says('Hecho.'));
    expect(run.mock.calls[0][2]).toEqual({ call_id: 'p1', continuation: null });
  });

  it('of several the page offers, the one asked for', async () => {
    const other = vi.fn();
    const run = vi.fn<AssistantPageTool['run']>(() => 'Proposed.');
    openPage({ ...proposeTool(other), name: 'sheet_read' }, proposeTool(run), { ...proposeTool(other), name: 'sheet_undo' });
    const { post } = hub(asks(PROPOSE), says('Hecho.'));
    await assistantWith(post).ask('añade 4 h');
    expect(run).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it.each([
    ['a text as it is', 'Two rows proposed.', 'Two rows proposed.'],
    ['nothing as done', undefined, 'Done.'],
  ])('the model hears %s', async (_, answered, content) => {
    const { assistant } = await turnWith(proposeTool(() => answered), asks(PROPOSE), says('Hecho.'));
    expect(heard(assistant.state.thread.conversation)).toEqual([content]);
  });

  it("the host's tools asked for beside it wait for the host, which never hears of the page's", async () => {
    const { bodies } = await turnWith(proposeTool(), asks(LIST, PROPOSE), [
      { type: 'executed', call_id: 'r1', name: 'demo.item.list', app: 'demo', kind: 'query', outcome: 'ok', code: '' },
      ...says('Hecho.'),
    ]);
    expect(bodies[1].pending).toEqual([LIST]);
    expect(bodies[1].messages.slice(1)).toEqual([asked(LIST, PROPOSE), { role: 'tool', tool_call_id: 'p1', content: 'Proposed.' }]);
  });

  it('a write asked for beside it still stops on its card', async () => {
    const run = vi.fn<AssistantPageTool['run']>(() => 'Proposed.');
    const { assistant, bodies } = await turnWith(proposeTool(run), asks(CREATE, PROPOSE), [
      { type: 'confirm', card: CARD, call: CREATE },
      done({ pending: [CREATE], continuation: 'tok' }),
    ]);
    expect(bodies[1].pending).toEqual([CREATE]);
    expect(assistant.state.confirm).toEqual({ card: CARD, call: CREATE, more: false });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('several are done one after another, in the order asked', async () => {
    const order: unknown[] = [];
    const tool = proposeTool(async ({ hours }) => {
      order.push(`start ${String(hours)}`);
      await Promise.resolve();
      order.push(`end ${String(hours)}`);
    });
    const second: PendingCall = { ...PROPOSE, call_id: 'p2', arguments: '{"hours":2}' };
    await turnWith(tool, asks(PROPOSE, second), says('Hecho.'));
    expect(order).toEqual(['start 4', 'end 4', 'start 2', 'end 2']);
  });
});

describe('the page that offered it, and nobody else', () => {
  async function whileTheModelThinks(page: ReturnType<typeof openPage>, then: () => void) {
    const { post, bodies } = hub(asks(PROPOSE), says('Ya no está.'));
    const assistant = assistantWith(async (body, options) => {
      await post(body, options);
      then();
      then = () => {};
    });
    await assistant.ask('añade 4 h');
    page.close();
    return { bodies, heard: heard(assistant.state.thread.conversation) };
  }

  it('a page closed meanwhile does nothing, and the model hears so', async () => {
    const run = vi.fn();
    const page = openPage(proposeTool(run));
    const turn = await whileTheModelThinks(page, page.close);
    expect(run).not.toHaveBeenCalled();
    expect(JSON.parse(String(turn.heard[0]))).toMatchObject({ error: { code: 'assistant.page_closed' } });
  });

  it('another page with a tool of that name never gets it', async () => {
    const [run, other] = [vi.fn(), vi.fn()];
    const page = openPage(proposeTool(run));
    await whileTheModelThinks(page, () => {
      page.close();
      openPage(proposeTool(other));
    });
    expect(run).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
  });

  it('a page opened over it with a tool of that name does not take it', async () => {
    const [run, other] = [vi.fn(), vi.fn()];
    const page = openPage(proposeTool(run));
    await whileTheModelThinks(page, () => openPage(proposeTool(other)));
    expect(run).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it('a page left and back is the same page', async () => {
    const run = vi.fn();
    const page = openPage(proposeTool(run));
    await whileTheModelThinks(page, () => {
      page.close();
      page.open();
    });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('a tool the page no longer offers is not done', async () => {
    const run = vi.fn();
    const page = openPage(proposeTool(run));
    const turn = await whileTheModelThinks(page, () => page.change());
    expect(run).not.toHaveBeenCalled();
    expect(JSON.parse(String(turn.heard[0]))).toMatchObject({ error: { code: 'assistant.page_closed' } });
  });
});

describe('a page that cannot do it', () => {
  it.each(['not json', '[]', 'null', '"text"'])('is not asked with arguments that are no object: %s', async (text) => {
    const run = vi.fn();
    const { assistant } = await turnWith(proposeTool(run), asks({ ...PROPOSE, arguments: text }), says('…'));
    expect(run).not.toHaveBeenCalled();
    expect(JSON.parse(String(heard(assistant.state.thread.conversation)[0]))).toMatchObject({ error: { code: 'invalid_payload' } });
  });

  it('is asked with none when the model gives none', async () => {
    const run = vi.fn();
    await turnWith(proposeTool(run), asks({ ...PROPOSE, arguments: '' }), says('…'));
    expect(run.mock.calls[0][0]).toEqual({});
  });

  it('tells the model the refusal of the API, field by field', async () => {
    const refusal = new ApiError(422, 'invalid_payload', 'Some data does not fit.', { quantity: 'Too large' });
    const { assistant, answer } = await turnWith(proposeTool(() => Promise.reject(refusal)), asks(PROPOSE), says('Dime cuántas.'));
    expect(JSON.parse(String(heard(assistant.state.thread.conversation)[0]))).toEqual({
      error: { code: 'invalid_payload', message: 'Some data does not fit.', fields: { quantity: 'Too large' } },
    });
    expect(answer).toMatchObject({ text: 'Dime cuántas.', done: true });
    expect(answer.error).toBeUndefined();
  });

  it('tells the model why it refuses', async () => {
    const tool = proposeTool(() => {
      throw new Error('There is no section «Otros».');
    });
    const { assistant } = await turnWith(tool, asks(PROPOSE), says('No hay.'));
    expect(JSON.parse(String(heard(assistant.state.thread.conversation)[0]))).toEqual({
      error: { code: 'assistant.page_tool_failed', message: 'There is no section «Otros».' },
    });
  });
});

describe('«Stop» and leaving while the page works', () => {
  it('«Stop» ends the turn at once, tells the page and leaves no call unanswered', async () => {
    const page = working();
    openPage(proposeTool(page.run));
    const { post, bodies } = hub(asks(PROPOSE, { ...PROPOSE, call_id: 'p2' }));
    const assistant = assistantWith(post);
    const turn = assistant.ask('añade 4 h');
    await vi.waitFor(() => expect(page.run).toHaveBeenCalled());
    expect(assistant.state.busy).toBe(true);
    assistant.stop();
    await turn;
    expect(page.run).toHaveBeenCalledTimes(1);
    expect(page.run.mock.calls[0][1].aborted).toBe(true);
    expect(assistant.state.thread.bubbles.at(-1)).toMatchObject({ stopped: true, done: true });
    expect(assistant.state.busy).toBe(false);
    for (const call of ['p1', 'p2']) expect(heard(assistant.state.thread.conversation, call), call).toHaveLength(1);
    expect(bodies).toHaveLength(1);
    page.finish('late');
  });

  it('a new conversation hears nothing of it', async () => {
    const page = working();
    openPage(proposeTool(page.run));
    const { post, bodies } = hub(asks(PROPOSE));
    const assistant = assistantWith(post);
    const turn = assistant.ask('añade 4 h');
    await vi.waitFor(() => expect(page.run).toHaveBeenCalled());
    assistant.newConversation();
    page.finish('late');
    await turn;
    expect(assistant.state.thread.conversation).toEqual([]);
    expect(bodies).toHaveLength(1);
  });
});

describe('what the answer says of it', () => {
  it('what the page did is no false claim, and leaves no receipt of a write', async () => {
    const { answer } = await turnWith(proposeTool(), asks(PROPOSE), says('He añadido la línea a la hoja.'));
    expect(answer.notices).toEqual([]);
    expect(answer.executed).toEqual([]);
  });

  it('what the page did earlier in the conversation is no false claim when told again', async () => {
    const telling = says('He añadido la línea «Montaje» a la hoja.');
    const asking = { ...PROPOSE, arguments: '{"description":"Montaje"}' };
    const { assistant } = await turnWith(proposeTool(), asks(asking), says('Listo.'), telling);
    await assistant.ask('¿qué has hecho?');
    expect(assistant.state.thread.bubbles.at(-1)!.notices).toEqual([]);
  });

  it('a page that could not do it and an answer that says it did is flagged', async () => {
    const tool = proposeTool(() => Promise.reject(new Error('no')));
    const { answer } = await turnWith(tool, asks(PROPOSE), says('He añadido la línea a la hoja.'));
    expect(answer.notices).toEqual(['claimed_change']);
  });

  it('an identifier the page answered was read', async () => {
    const id = '0193e1c2-7a4b-7c3d-9e8f-0a1b2c3d4e5f';
    const { answer } = await turnWith(proposeTool(() => ({ id })), asks(PROPOSE), says(`Es la ${id}.`));
    expect(answer.notices).toEqual([]);
  });
});
