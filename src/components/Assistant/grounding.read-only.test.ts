import { describe, expect, it } from 'vitest';

import { asked, assistantWith, done, hub, LIST } from './__tests__/assistant-state';
import { notices, ran } from './__tests__/grounding';

const READ = ran('ok', 'query');
// Real answers of a turn that only read the business and its records, with no card and nothing claimed.
const WEBSITE_DRAFT =
  'Puedo preparar la página con el nombre del negocio, que ya está registrado como QA Restaurante 20261128-0206. Para la ubicación y el horario necesito estos datos: la dirección completa y el horario de cada día.';
const RETURNED_SALE =
  'La venta T-0042 se devolvió el 26 de noviembre por 18,50 €. Es de una ficha cuyo cliente se ha borrado, así que no sale su nombre.';

describe('a turn that only read data', () => {
  it('the real answers that describe what was read are no claim', () => {
    expect(notices(WEBSITE_DRAFT, [READ, READ])).toEqual([]);
    expect(notices(RETURNED_SALE, [READ])).toEqual([]);
  });

  it('a change told with no one saying who made it is how the records read', () => {
    for (const answer of [
      'El nombre ya está registrado como Café Triana.',
      'Se ha borrado el cliente de esa venta.',
      'The customer of that sale has been deleted.',
      'Ya queda guardado desde ayer.',
      'The price is now updated every night.',
    ]) {
      expect(notices(answer, [READ]), answer).toEqual([]);
    }
  });

  it('the assistant saying what it did is still a claim', () => {
    for (const answer of ['He actualizado el precio.', "I've saved the price.", 'Ya he creado el cliente.']) {
      expect(notices(answer, [READ]), answer).toEqual(['claimed_change']);
    }
  });

  it('a change the answer says is done is still a claim', () => {
    for (const answer of ['Listo, ya está actualizado el precio.', '¡Hecho! El cliente queda guardado.', 'Done: the price has been updated.']) {
      expect(notices(answer, [READ]), answer).toEqual(['claimed_change']);
    }
  });
});

describe('a change told with no one saying who made it', () => {
  it('is a claim when the turn read nothing', () => {
    expect(notices('El nombre ya está registrado como Café Triana.')).toEqual(['claimed_change']);
    expect(notices('Se ha borrado el cliente de esa venta.')).toEqual(['claimed_change']);
  });

  it('is a claim when a write of the turn was tried and did not go through', () => {
    for (const outcome of ['cancelled', 'error', 'refused'] as const) {
      expect(notices('Se ha borrado el cliente de esa venta.', [READ, ran(outcome)]), outcome).toEqual(['claimed_change']);
    }
  });

  it('a read that failed read nothing', () => {
    expect(notices('Se ha borrado el cliente de esa venta.', [ran('error', 'query')])).toEqual(['claimed_change']);
  });
});

describe('in the panel', () => {
  async function noticesAfterARead(answer: string) {
    const { post } = hub(
      [done({ append: [asked(LIST)], pending: [LIST], continuation: 'tok' })],
      [
        { type: 'executed', call_id: 'r1', name: 'demo.item.list', app: 'demo', kind: 'query', outcome: 'ok', code: '' },
        { type: 'text', text: answer },
        done({ append: [{ role: 'tool', tool_call_id: 'r1', content: '{"rows":[]}' }] }),
      ],
    );
    const assistant = assistantWith(post);
    await assistant.ask('Quiero empezar la página web del bar');
    return assistant.state.thread.bubbles.at(-1)!.notices;
  }

  it('an answer that describes what the turn read carries no notice', async () => {
    expect(await noticesAfterARead(WEBSITE_DRAFT)).toEqual([]);
  });

  it('an answer that says the assistant changed something after only reading is flagged', async () => {
    expect(await noticesAfterARead('He actualizado el precio.')).toEqual(['claimed_change']);
  });
});
