import { describe, expect, it, vi } from 'vitest';

import { asked, CARD, CREATE, done, LIST } from './__tests__/assistant-state';
import { emptyThread } from './history';
import { bodyOf, cancelOf, frameReader, markWeb, newRound, settle, type Turn } from './round';
import type { TurnFrame } from './stream';

function aTurn(text = ''): Turn {
  const bubble = { id: 'b1', role: 'assistant' as const, text, files: [], notices: [], done: false };
  return { bubble, question: 'q', pending: [], continuation: null, executed: [], results: [], web: false };
}

describe('the frames of a round, written into its turn', () => {
  it('the first text of a round starts its own paragraph, and its pieces are joined as they come', () => {
    const turn = aTurn('Before.');
    const round = newRound();
    const read = frameReader(turn, round, vi.fn());
    read({ type: 'text', text: '' });
    expect(round.spoke).toBe(false);
    read({ type: 'text', text: 'Now ' });
    read({ type: 'text', text: 'this.' });
    expect(turn.bubble.text).toBe('Before.\n\nNow this.');
    expect(round.spoke).toBe(true);
  });

  const note = "I need Lucía Ferrer's member id, so I'll check the people in QA Taller.";

  /** A round of `turn` that writes `note` in two pieces: its reader, to close it. */
  function writingTheNote(turn: Turn, round = newRound()): (frame: TurnFrame) => void {
    const read = frameReader(turn, round, vi.fn());
    read({ type: 'text', text: note.slice(0, 20) });
    read({ type: 'text', text: note.slice(20) });
    return read;
  }

  it('by default, what a round wrote beside the tools it asks for stays in the bubble: a host may put there what goes with a card', () => {
    const turn = aTurn();
    const read = frameReader(turn, newRound(), vi.fn());
    read({ type: 'text', text: note });
    read(done({ append: [{ ...asked(LIST), content: note }], pending: [LIST] }));
    expect(turn.bubble.text).toBe(note);
  });

  it('with `lastMessageOnly`, what a round wrote beside the tools it asks for is its working note: seen while written, its `done` takes it out', () => {
    const turn = { ...aTurn(), lastMessageOnly: true };
    const round = newRound();
    const read = writingTheNote(turn, round);
    expect(turn.bubble.text).toBe(note);
    read(done({ append: [{ ...asked(LIST), content: note }], pending: [LIST] }));
    expect(turn.bubble.text).toBe('');
    expect(round.spoke).toBe(true);
  });

  it('a round whose `done` says its words are a working note (`note`) takes out its own paragraph alone: what earlier rounds said stays', () => {
    const turn = aTurn('Vas a cerrar la sesión S-1.');
    const read = writingTheNote(turn);
    expect(turn.bubble.text).toBe(`Vas a cerrar la sesión S-1.\n\n${note}`);
    read(done({ append: [asked(LIST)], pending: [LIST], note: true }));
    expect(turn.bubble.text).toBe('Vas a cerrar la sesión S-1.');
  });

  it('a round marked as a note that wrote nothing leaves the bubble as it was', () => {
    const turn = aTurn('Vas a cerrar la sesión S-1.');
    frameReader(turn, newRound(), vi.fn())(done({ append: [asked(LIST)], pending: [LIST], note: true }));
    expect(turn.bubble.text).toBe('Vas a cerrar la sesión S-1.');
  });

  it('a working note of the first round leaves the bubble empty, and the next round starts it with no blank line', () => {
    const turn = aTurn();
    writingTheNote(turn)(done({ append: [asked(LIST)], pending: [LIST], note: true }));
    expect(turn.bubble.text).toBe('');
    frameReader(turn, newRound(), vi.fn())({ type: 'text', text: 'Tienes 3.' });
    expect(turn.bubble.text).toBe('Tienes 3.');
  });

  it('with `lastMessageOnly`, a round that asks for no tool keeps its text, also one that failed half way', () => {
    for (const closing of [[], [{ type: 'error', code: 'assistant.provider_failed', retriable: true }]] as const) {
      const turn = { ...aTurn(), lastMessageOnly: true };
      const read = frameReader(turn, newRound(), vi.fn());
      read({ type: 'text', text: 'Tienes 3 negocios.' });
      for (const frame of closing) read(frame);
      read(done({ append: [{ role: 'assistant', content: 'Tienes 3 negocios.' }] }));
      expect(turn.bubble.text).toBe('Tienes 3 negocios.');
    }
  });

  it('keeps what ran, the card, the failure and the `done` of the round; the usage goes to its listener', () => {
    const turn = aTurn();
    const round = newRound();
    const onUsage = vi.fn();
    const read = frameReader(turn, round, onUsage);
    const closed = done({ pending: [LIST] });
    read({ type: 'executed', call_id: 'r1', name: 'demo__item__list', app: 'demo', app_name: 'Demo', screen: 'items', kind: 'query', outcome: 'ok', code: '' });
    read({ type: 'usage', used: 3, limit: 30, resets_at: null, demo: true });
    read({ type: 'confirm', card: CARD, call: CREATE });
    read({ type: 'error', code: 'assistant.unavailable', retriable: true });
    read(closed);
    expect(turn.executed).toEqual([{ name: 'demo__item__list', kind: 'query', outcome: 'ok', app: 'demo', app_name: 'Demo', screen: 'items' }]);
    expect(onUsage.mock.calls).toEqual([[{ used: 3, limit: 30, resets_at: null, demo: true }]]);
    expect(round.confirm).toEqual({ card: CARD, call: CREATE });
    expect(round.failure).toEqual({ code: 'assistant.unavailable', details: { retriable: true } });
    expect(round.done).toBe(closed);
  });

  it('a file a read hands the person goes under the answer as soon as the read ran, beside what ran; a read that hands none says `file: null`', () => {
    const turn = aTurn();
    const read = frameReader(turn, newRound(), vi.fn());
    const file = { filename: 'inventario-productos.csv', content_type: 'text/csv', content: '﻿Nombre;SKU\nCaña;C-1\n' };
    read({ type: 'executed', call_id: 'r1', name: 'demo.item.export', app: 'demo', app_name: 'Demo', kind: 'query', outcome: 'ok', code: '', file });
    read({ type: 'executed', call_id: 'r2', name: 'demo.item.list', app: 'demo', app_name: 'Demo', kind: 'query', outcome: 'ok', code: '', file: null });
    expect(turn.bubble.handed).toEqual([file]);
    expect(turn.executed.map((row) => row.name)).toEqual(['demo.item.export', 'demo.item.list']);
  });

  it('keeps why a write failed, as the server said it, for its receipt', () => {
    const turn = aTurn();
    const read = frameReader(turn, newRound(), vi.fn());
    const reason = { es: 'Este elemento está cerrado: ábrelo para añadir líneas.' };
    read({ type: 'executed', call_id: 'c1', name: 'demo.item.add_line', app: 'demo', app_name: 'Demo', kind: 'command', outcome: 'error', code: 'demo.item_done', reason });
    expect(turn.executed).toEqual([{ name: 'demo.item.add_line', kind: 'command', outcome: 'error', app: 'demo', app_name: 'Demo', reason }]);
  });

  it('a spent allowance hands its own numbers to the usage, so that the foot never contradicts the refusal', () => {
    const onUsage = vi.fn();
    const read = frameReader(aTurn(), newRound(), onUsage);
    read({ type: 'error', code: 'assistant.quota_exceeded', used: 30, limit: 30, resets_at: '2026-12-01', demo: true });
    read({ type: 'error', code: 'assistant.quota_exceeded', used: 30, limit: 30, resets_at: 1, demo: 'yes' });
    read({ type: 'error', code: 'assistant.quota_exceeded', used: '30', limit: 30 });
    read({ type: 'error', code: 'assistant.quota_exceeded', used: 30, limit: null });
    read({ type: 'error', code: 'assistant.unavailable', used: 30, limit: 30 });
    expect(onUsage.mock.calls).toEqual([
      [{ used: 30, limit: 30, resets_at: '2026-12-01', demo: true }],
      [{ used: 30, limit: 30, resets_at: null, demo: false }],
    ]);
  });
});

describe('where the answer came from, after a round', () => {
  it('the `done` says it; without one, a round that wrote leaves it unknown and a silent one changes nothing', () => {
    const cases: [boolean | undefined, Partial<ReturnType<typeof newRound>>, boolean | undefined][] = [
      [false, { done: done({ web: true }) as never }, true],
      [true, { done: done({ web: false }) as never }, true],
      [false, { done: done() as never }, undefined],
      [false, { spoke: true }, undefined],
      [false, {}, false],
      [undefined, {}, undefined],
    ];
    for (const [sofar, round, after] of cases) {
      const turn = { ...aTurn(), web: sofar };
      markWeb(turn, { ...newRound(), ...round });
      expect([turn.web, turn.bubble.web]).toEqual([after, after]);
    }
  });
});

describe('the request of a round', () => {
  it('carries the whole conversation and the setup, and only what the turn still owes', () => {
    const thread = { ...emptyThread('u1'), setup: true };
    thread.conversation.push({ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,AA' }, filename: 'a.png' }] });
    expect(bodyOf(aTurn(), { thread }, undefined)).toEqual({
      messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,AA' } }] }],
      setup: true,
    });
    const owing = { ...aTurn(), continuation: 'k1', pending: [CREATE] };
    const decision = { call_id: 'c1', accepted: true };
    expect(bodyOf(owing, { thread }, decision)).toMatchObject({ continuation: 'k1', pending: [CREATE], decision });
  });

  it('keeps the name of an attached image for a host whose turn takes it, so its tools may keep the image', () => {
    const thread = emptyThread('u1');
    const image = { type: 'image_url' as const, image_url: { url: 'data:image/png;base64,AA' }, filename: 'a.png' };
    thread.conversation.push({ role: 'user', content: [image] });
    expect(bodyOf(aTurn(), { thread, imageNames: true }, undefined).messages).toEqual([{ role: 'user', content: [image] }]);
  });

  it('a call that is not done is heard by the model as a «Cancel»', () => {
    expect(cancelOf('c1')).toEqual({ call_id: 'c1', accepted: false, typed: '', stop: false });
  });
});

describe('what the `done` of a round leaves', () => {
  it('the messages it appended, the results of the tools, and what the next round owes', () => {
    const turn = aTurn();
    const conversation = emptyThread('u1').conversation;
    const append = [asked(LIST), { role: 'tool' as const, tool_call_id: 'r1', content: '[]' }, { role: 'assistant' as const, content: 'None.' }];
    settle(turn, conversation, done({ append, pending: [CREATE], continuation: 'k2' }) as Parameters<typeof settle>[2]);
    expect(conversation).toEqual(append);
    expect(turn.results).toEqual(['[]']);
    expect([turn.pending, turn.continuation]).toEqual([[CREATE], 'k2']);
  });
});
