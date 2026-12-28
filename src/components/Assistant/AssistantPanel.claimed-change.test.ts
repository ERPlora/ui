// The notice under an answer that tells a change as made when none was made in it, as the person reads it with the
// receipts of the conversation. The panel does not know which change the answer speaks of, so the sentence has to be true
// with nothing done before it, with what the answer tells done in an earlier one, and with something else done there.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { answer, assistant, panel, script, setUpPanel, tearDownPanel } from './__tests__/assistant-panel';
import { flush } from './__tests__/mount-assistant';
import type { TurnFrame } from './stream';

type Outcome = 'ok' | 'cancelled';
type Language = 'en' | 'es';

beforeEach(setUpPanel);
afterEach(tearDownPanel);

const NOTICE: Record<Language, string> = {
  en: 'No action was completed in this answer. If there is a “Done” receipt further up, that was done.',
  es: 'En esta respuesta no se ha completado ninguna acción. Si más arriba hay un recibo «Hecho», eso sí se hizo.',
};
const DONE: Record<Language, string> = { en: 'Done: Create in Demo', es: 'Hecho: Crear en Demo' };
const CANCELLED: Record<Language, string> = { en: 'Not done, cancelled: Create in Demo', es: 'No se hizo, cancelado: Crear en Demo' };

/** An answer whose turn ran the creation of an item, with how it went. */
const created = (outcome: Outcome, text: string): TurnFrame[] => [
  { type: 'executed', call_id: 'c1', name: 'demo.item.create', app: 'demo', app_name: 'Demo', kind: 'command', outcome, code: '' },
  ...answer(text),
];

/** What is read under the answers, from top to bottom, once each of `turns` has been asked and answered. */
async function readUnderTheAnswers(language: Language, turns: TurnFrame[][]): Promise<string[]> {
  const { wrapper } = await panel({ locale: language });
  for (const turn of turns) {
    script.push(turn);
    await assistant.ask('…');
    for (let i = 0; i < 3; i += 1) await flush();
  }
  return wrapper.findAll('[data-testid="assistant-receipt"], [data-testid^="assistant-notice-"]').map((row) => row.text());
}

describe.each<Language>(['en', 'es'])('a change told as made in an answer that made none (%s)', (language) => {
  it('with nothing done in the conversation', async () => {
    expect(await readUnderTheAnswers(language, [answer('He creado la Mesa 4.')])).toEqual([NOTICE[language]]);
  });

  it('with that change made in an earlier answer, whose receipt is further up', async () => {
    const turns = [created('ok', 'He creado la Mesa 4.'), answer('En esta conversación he creado la Mesa 4.')];
    expect(await readUnderTheAnswers(language, turns)).toEqual([DONE[language], NOTICE[language]]);
  });

  it('with another change made in an earlier answer', async () => {
    const turns = [created('ok', 'He creado la Mesa 4.'), answer('He cambiado el precio de la Mesa 4.')];
    expect(await readUnderTheAnswers(language, turns)).toEqual([DONE[language], NOTICE[language]]);
  });

  it('with that change cancelled in the same answer', async () => {
    const turns = [created('cancelled', 'He creado la Mesa 4.')];
    expect(await readUnderTheAnswers(language, turns)).toEqual([CANCELLED[language], NOTICE[language]]);
  });
});
