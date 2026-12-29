import { describe, expect, it } from 'vitest';

import { afterList, asked, assistantWith, CARD, CREATE, CREATE_CANCELLED, done, hub, LIST, onCard } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';

/** Everything the panel saved, as written. */
const saved = (storage: Storage) => Array.from({ length: storage.length }, (_, at) => storage.getItem(storage.key(at)!)).join('\n');

const NOTE = 'I need the tax category with a 10 % rate.';
const ANSWER = 'Hay dos categorías de impuestos con el 10 %. ¿Cuál quieres para los dos productos?';

describe('a host that marks a round’s words as a working note (`note` on its `done`): the answer is what the person reads', () => {
  it('a note in English before a read, then the answer in Spanish: the bubble and the saved conversation keep the Spanish alone', async () => {
    const { post } = hub(
      [{ type: 'text', text: NOTE }, done({ append: [asked(LIST)], pending: [LIST], continuation: 'tok', note: true })],
      afterList(ANSWER),
    );
    const storage = memoryStorage();
    const assistant = assistantWith(post, storage);
    await assistant.ask('Crea dos productos con IVA del 10 %');
    expect(assistant.state.thread.bubbles.filter((b) => b.role === 'assistant').map((b) => b.text)).toEqual([ANSWER]);
    expect(assistantWith(hub().post, storage).state.thread.bubbles.at(-1)!.text).toBe(ANSWER);
    expect(saved(storage)).not.toContain(NOTE);
  });

  it('a round the host does not mark keeps its words: the summary before a dangerous card stays with the answer after it', async () => {
    const summary = 'Vas a cerrar la sesión S-1: contado 250,00 €, 2 cuentas abiertas.';
    const { post } = hub(
      [{ type: 'text', text: NOTE }, done({ append: [asked(LIST)], pending: [LIST], note: true })],
      [...afterList(summary).slice(0, 2), done({ append: [{ ...asked(CREATE), content: summary }], pending: [CREATE] })],
      onCard(),
      [CREATE_CANCELLED, { type: 'text', text: 'No lo he hecho.' }, done()],
    );
    const assistant = assistantWith(post);
    await assistant.ask('cierra la caja con 250 €');
    expect(assistant.state.confirm?.card).toEqual(CARD);
    expect(assistant.state.thread.bubbles.at(-1)!.text).toBe(summary);
    await assistant.decide(false);
    expect(assistant.state.thread.bubbles.at(-1)!.text).toBe(`${summary}\n\nNo lo he hecho.`);
  });
});
