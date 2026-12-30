import { describe, expect, it, vi } from 'vitest';

import { asked, assistantWith, CARD, CREATE, done, hub, LIST, onCard } from './__tests__/assistant-state';
import { asks, heard, openPage, PROPOSE, proposeTool, says } from './__tests__/page-tools';
import type { AssistantCard } from './card';
import type { AssistantPageTool, PageCall } from './pageTools';
import type { Decision, PendingCall, TurnFrame } from './stream';

const SECOND: PendingCall = { ...PROPOSE, call_id: 'p2' };

/** An assistant asked something whose page tool waits for the person on `card`; `asking` ends with the turn. */
async function onPageCard(script: TurnFrame[][], card: AssistantCard = CARD) {
  const heardBy: Decision[] = [];
  const run = vi.fn<AssistantPageTool['run']>(async (_args, _signal, call: PageCall) => {
    const decision = await call.confirm(card);
    heardBy.push(decision);
    return decision.accepted ? 'Written.' : 'Cancelled.';
  });
  openPage(proposeTool(run));
  const { post, bodies } = hub(...script);
  const assistant = assistantWith(post);
  const asking = assistant.ask('escribe');
  await vi.waitFor(() => expect(run).toHaveBeenCalled());
  return { assistant, asking, heardBy, run, bodies };
}

describe('a page tool that asks the person before it writes (`call.confirm`)', () => {
  it('waits on the card of the chat, with nothing sent meanwhile', async () => {
    const { assistant, asking, heardBy, bodies } = await onPageCard([asks(PROPOSE), says('Hecho.')]);
    expect(assistant.state.confirm).toEqual({ card: CARD, call: PROPOSE, more: false });
    expect([assistant.state.busy, heardBy, bodies.length]).toEqual([true, [], 1]);
    await assistant.decide(true);
    await asking;
  });

  it('goes on with what the person typed, and the card leaves', async () => {
    const { assistant, asking, heardBy } = await onPageCard([asks(PROPOSE), says('Hecho.')]);
    await assistant.decide(true, 'BORRAR');
    expect(assistant.state.confirm).toBeNull();
    await asking;
    expect(heardBy).toEqual([{ call_id: 'p1', accepted: true, typed: 'BORRAR', stop: false }]);
    expect(heard(assistant.state.thread.conversation)).toEqual(['Written.']);
    expect([assistant.state.busy, assistant.state.thread.bubbles.at(-1)?.text]).toEqual([false, 'Hecho.']);
  });

  it('hears a «Cancel», and only the next call goes on', async () => {
    const { assistant, asking, heardBy, run } = await onPageCard([asks(PROPOSE, SECOND), says('Vale.')]);
    expect(assistant.state.confirm?.more).toBe(true);
    await assistant.decide(false);
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(assistant.state.confirm).toEqual({ card: CARD, call: SECOND, more: false });
    await assistant.decide(true);
    await asking;
    expect(heardBy.map(({ call_id, accepted }) => [call_id, accepted])).toEqual([['p1', false], ['p2', true]]);
  });

  it.each([
    ['«Cancel all»', (assistant: ReturnType<typeof assistantWith>) => void assistant.decide(false, '', true)],
    ['«Stop»', (assistant: ReturnType<typeof assistantWith>) => assistant.stop()],
  ])('%s cancels it and the calls behind it, the host’s too, and the model answers', async (_name, press) => {
    const { assistant, asking, heardBy, run, bodies } = await onPageCard([asks(PROPOSE, CREATE, SECOND), says('No he hecho nada.')]);
    press(assistant);
    await asking;
    expect(heardBy).toEqual([{ call_id: 'p1', accepted: false, typed: '', stop: true }]);
    expect(run).toHaveBeenCalledTimes(1);
    for (const callId of ['c1', 'p2']) {
      expect(heard(assistant.state.thread.conversation, callId)).toEqual([expect.stringContaining('assistant.stopped')]);
    }
    expect(bodies[1].pending).toBeUndefined();
    expect(assistant.state.thread.bubbles.at(-1)?.text).toBe('No he hecho nada.');
  });

  it('a card that cannot be done from the chat is never shown: the tool hears a «Cancel» and the answer says so', async () => {
    const { assistant, asking, heardBy } = await onPageCard([asks(PROPOSE), says('Hazlo en su pantalla.')], { ...CARD, blocked: true });
    await asking;
    expect(heardBy).toEqual([{ call_id: 'p1', accepted: false, typed: '', stop: false }]);
    expect(assistant.state.thread.bubbles.at(-1)?.blocked).toBe(true);
  });

  it('a new conversation takes the card away and the tool hears a «Cancel»', async () => {
    const { assistant, asking, heardBy } = await onPageCard([asks(PROPOSE)]);
    assistant.newConversation();
    await asking;
    await vi.waitFor(() => expect(heardBy).toEqual([{ call_id: 'p1', accepted: false, typed: '', stop: false }]));
    expect([assistant.state.confirm, assistant.state.busy, assistant.state.thread.bubbles]).toEqual([null, false, []]);
  });

  it('a tool that asks once its turn was stopped shows no card', async () => {
    let ask: () => Promise<Decision> = () => Promise.reject(new Error('not asked'));
    openPage(proposeTool((_args, _signal, call) => {
      ask = () => call.confirm(CARD);
      return new Promise(() => {});
    }));
    const assistant = assistantWith(hub(asks(PROPOSE)).post);
    const asking = assistant.ask('escribe');
    await vi.waitFor(() => expect(assistant.state.thread.conversation).toHaveLength(2));
    assistant.stop();
    await asking;
    expect(await ask()).toMatchObject({ accepted: false });
    expect(assistant.state.confirm).toBeNull();
  });
});

describe('a page tool that ends without waiting for its card', () => {
  it('takes the card with it, and the card of the host’s next write is answered to the host', async () => {
    openPage(proposeTool((_args, _signal, call) => {
      void call.confirm(CARD);
      return 'Gone on.';
    }));
    const { post, bodies } = hub(asks(PROPOSE), onCard(), says('Hecho.'));
    const assistant = assistantWith(post);
    await assistant.ask('escribe');
    expect(assistant.state.confirm?.call).toEqual(CREATE);
    await assistant.decide(true);
    expect(bodies[2].decision).toMatchObject({ call_id: 'c1', accepted: true });
  });
});

describe('what a page tool knows of the conversation', () => {
  it('has whether the person attached a file, in an earlier message too', async () => {
    const seen: boolean[] = [];
    openPage(proposeTool((_args, _signal, call) => void seen.push(call.attached)));
    const assistant = assistantWith(hub(asks(PROPOSE), says('1'), says('2'), asks(SECOND), says('3')).post);
    await assistant.ask('sin nada');
    assistant.state.files.push({ name: 'carta.pdf', mime: 'application/pdf', data: 'JVBE' });
    await assistant.ask('mira');
    await assistant.ask('escribe');
    expect(seen).toEqual([false, true]);
  });

  it('has the files the person attached, with their content, in the order they did', async () => {
    const seen: PageCall['files'][] = [];
    openPage(proposeTool((_args, _signal, call) => void seen.push(call.files)));
    const assistant = assistantWith(hub(says('1'), says('2'), asks(PROPOSE), says('3')).post);
    assistant.state.files.push({ name: 'carta.pdf', mime: 'application/pdf', data: 'JVBE' });
    await assistant.ask('mira');
    assistant.state.files.push({ name: 'foto.png', mime: 'image/png', data: 'iVBO' }, { name: 'notas.txt', mime: 'text/plain', data: 'SG9s' });
    await assistant.ask('y esto');
    await assistant.ask('guárdalos');
    expect(seen).toEqual([
      [
        { name: 'carta.pdf', mime: 'application/pdf', data: 'JVBE' },
        { name: 'foto.png', mime: 'image/png', data: 'iVBO' },
        { name: 'notas.txt', mime: 'text/plain', data: 'SG9s' },
      ],
    ]);
  });

  it('has the calls the host still owes left as they are', async () => {
    openPage(proposeTool());
    const { post, bodies } = hub([done({ append: [asked(PROPOSE, LIST)], pending: [PROPOSE, LIST] })], says('Hecho.'));
    await assistantWith(post).ask('escribe');
    expect(bodies[1].pending).toEqual([LIST]);
  });
});
