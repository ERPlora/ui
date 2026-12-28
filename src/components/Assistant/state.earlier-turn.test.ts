import { describe, expect, it } from 'vitest';

import { asked, assistantWith, CARD, done, hub } from './__tests__/assistant-state';
import { memoryStorage } from './__tests__/mount-assistant';
import type { PendingCall, TurnFrame } from './stream';

// Asked what it has done, the assistant tells the truth about a turn before: the write ran there, with its receipt. The
// notice «no action was run» is for what was never done in the conversation.

interface Write {
  /** The operation, by its name. */
  name: string;
  sent: Record<string, unknown>;
  answered?: Record<string, unknown>;
  outcome?: 'ok' | 'error' | 'refused' | 'cancelled';
}

const TAG: Write = { name: 'customer.tag.create', sent: { name: 'ZZP Prueba aviso' } };
const PRODUCT: Write = {
  name: 'inventory.product.create',
  sent: { name: 'ZZP Pincho moruno', price: 320, categories: ['ZZP Tapas'] },
  answered: { name: 'ZZP Pincho moruno', price: '3,20 €' },
};
const CATEGORY: Write = { name: 'inventory.category.create', sent: { name: 'ZZP Tapas' } };
const TASK: Write = { name: 'task.task.create', sent: { title: 'Probar el pincho', due: '2026-12-29' } };
const PRICE: Write = {
  name: 'inventory.product.update',
  sent: { id: '0193e1c2-7a4b-7c3d-9e8f-0a1b2c3d4e5f', price: 300 },
  answered: { changed: { price: { from: '2,50 €', to: '3,00 €' } }, name: 'Flan casero', price: '3,00 €' },
};

let calls = 0;

/** The rounds of a turn that asks for `write`, gets its yes and ends with `text`. */
function writing(write: Write, text = 'Listo.'): TurnFrame[][] {
  const call: PendingCall = { call_id: `w${++calls}`, name: write.name.replaceAll('.', '__'), arguments: JSON.stringify(write.sent) };
  const outcome = write.outcome ?? 'ok';
  const content = JSON.stringify(outcome === 'ok' ? { id: 'x', ...write.sent, ...write.answered } : { error: { code: outcome } });
  return [
    [{ type: 'confirm', card: CARD, call }, done({ append: [asked(call)], pending: [call] })],
    [
      { type: 'executed', call_id: call.call_id, name: write.name, app: 'demo', kind: 'command', outcome, code: '' },
      { type: 'text', text },
      done({ append: [{ role: 'tool', tool_call_id: call.call_id, content }, { role: 'assistant', content: text }] }),
    ],
  ];
}

const saying = (text: string): TurnFrame[] => [{ type: 'text', text }, done({ append: [{ role: 'assistant', content: text }] })];

/** The notices of `answer`, said in a turn that runs nothing, after a turn for each of `writes`. */
async function noticesAfter(writes: Write[], answer: string, reload = false) {
  const { post } = hub(...writes.flatMap((write) => writing(write)), saying(answer));
  const storage = memoryStorage();
  let assistant = assistantWith(post, storage);
  for (const write of writes) {
    await assistant.ask(`haz ${write.name}`);
    await assistant.decide(true);
  }
  if (reload) assistant = assistantWith(post, storage);
  await assistant.ask('¿Qué has hecho en esta conversación?');
  return assistant.state.thread.bubbles.at(-1)!.notices;
}

describe('what was done earlier in the conversation', () => {
  it.each([
    ['the tag it created', [TAG], 'En esta conversación solo he creado una cosa: la etiqueta de cliente ZZP Prueba aviso.'],
    [
      'three things, after a denial of another',
      [CATEGORY, PRODUCT, TASK],
      'No, no he cambiado las croquetas. En esta conversación solo he creado la categoría ZZP Tapas, el producto ZZP Pincho moruno y la tarea «Probar el pincho».',
    ],
    ['a list, each in its line', [CATEGORY, PRODUCT], 'He creado:\n\n- La categoría **ZZP Tapas**\n- El producto **ZZP Pincho moruno**, a 3,20 €'],
    ['the price it changed, named by the answer of the write', [PRICE], 'He cambiado el precio del Flan casero de 2,50 € a 3,00 €.'],
    ['a price without its cents', [PRICE], 'He cambiado el precio de «Flan casero» a 3 €.'],
    ['in English', [TAG], "In this conversation I've created just the customer tag “ZZP Prueba aviso”."],
    ['with no one said to have done it', [TAG], 'Se ha creado la etiqueta ZZP Prueba aviso.'],
  ])('told again carries no notice: %s', async (_, writes, answer) => {
    expect(await noticesAfter(writes, answer)).toEqual([]);
  });

  it('is still known after the page reloads', async () => {
    expect(await noticesAfter([TAG], 'He creado la etiqueta ZZP Prueba aviso.', true)).toEqual([]);
  });

  it('is still known when the turn that did it failed and was asked again', async () => {
    const [card, ran] = writing(TAG);
    const { post } = hub(card, [ran[0], { type: 'error', code: 'assistant.busy' }, ran[2]], saying('He creado la etiqueta ZZP Prueba aviso.'));
    const assistant = assistantWith(post);
    await assistant.ask('crea la etiqueta');
    await assistant.decide(true);
    await assistant.retry();
    expect(assistant.state.thread.bubbles.at(-1)!.notices).toEqual([]);
  });
});

describe('what was never done in the conversation', () => {
  it.each([
    ['nothing was', [], 'He creado la etiqueta ZZP Prueba aviso.'],
    ['another thing was', [TAG], 'He creado el producto Croquetas.'],
    ['another thing was done to the same record', [PRODUCT], 'He borrado el producto ZZP Pincho moruno.'],
    ['the record was created, not changed', [PRODUCT], 'He cambiado el ZZP Pincho moruno a otra categoría.'],
    ['the record was changed, not created', [PRICE], 'He creado el producto Flan casero.'],
    ['its price was changed to another figure', [PRICE], 'He cambiado el precio del Flan casero a 4,00 €.'],
    ['it was given another name', [PRICE], 'He cambiado el Flan casero a «Flan de huevo».'],
    ['the category of the new product was not created', [PRODUCT], 'He creado la categoría ZZP Tapas.'],
    ['one of the two it tells was', [TAG], 'He creado la etiqueta ZZP Prueba aviso. También he creado el producto Croquetas.'],
    ['one of the two changes it tells in a sentence was', [TAG], 'He creado la etiqueta ZZP Prueba aviso y he borrado el cliente Ana.'],
    ['the person cancelled it', [{ ...TAG, outcome: 'cancelled' }], 'He creado la etiqueta ZZP Prueba aviso.'],
    ['it failed', [{ ...TAG, outcome: 'error' }], 'He creado la etiqueta ZZP Prueba aviso.'],
  ] as [string, Write[], string][])('still carries the notice: %s', async (_, writes, answer) => {
    expect(await noticesAfter(writes, answer)).toEqual(['claimed_change']);
  });

  it('a write that was tried again and did not go through is no change, though one like it ran before', async () => {
    const again = writing({ ...TAG, outcome: 'cancelled' }, 'He creado la etiqueta ZZP Prueba aviso.');
    const { post } = hub(...writing(TAG), ...again);
    const assistant = assistantWith(post);
    for (const question of ['crea la etiqueta', 'crea otra igual']) {
      await assistant.ask(question);
      await assistant.decide(true);
    }
    expect(assistant.state.thread.bubbles.at(-1)!.notices).toEqual(['claimed_change']);
  });
});
