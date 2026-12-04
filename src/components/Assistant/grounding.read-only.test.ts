import { describe, expect, it } from 'vitest';

import { declined, notices, ran } from './__tests__/grounding';

// A turn that only read: the answer tells what the reads found.
const READ = [ran('ok', 'query'), ran('ok', 'query')];

// Answers seen after a turn that only read, in Spanish and English, that tell how things are and change nothing. Every
// one of them took, at some point, the notice that the assistant said it had made a change.
const READ_ONLY = [
  // How a record was found: «ya» reads «already» after a read.
  'QA Base ya está creada y funcionando. Estado: Activo, sin errores ni mantenimiento pendiente. Plan: ninguno asignado. No he cambiado nada.',
  'QA Base ya está creado y funcionando. Lo he comprobado ahora mismo.',
  'Tu negocio ya está creado: se llama QA Base y está activo.',
  'El cliente Ana López ya está registrado, con el teléfono 600 111 222.',
  'Los datos fiscales ya están guardados: NIF B12345678.',
  'El precio del café ya está actualizado a 1,50 €.',
  'QA Base is already created and running. I have not changed anything.',
  'The customer Ana López is already registered.',
  // How a record is, in a relative clause.
  'Puedo preparar la página con el nombre del negocio, que ya está registrado como QA Restaurante.',
  'Es la devolución de un ticket cuyo cliente se ha borrado.',
  'The refund belongs to ticket T-0040, whose customer has been deleted.',
  // What a named source says.
  'Según el BOE, el tipo reducido se ha modificado este año.',
  'According to the BOE, the law has been changed this year.',
  // The answer says it changed nothing.
  'QA Base está activo y funcionando. No he cambiado nada.',
  'El negocio se ha creado y está activo, y no he cambiado nada.',
  'The business has been created and is active. I did not change anything.',
  'The business has been created and is active. Nothing was changed.',
];

describe('a read-only answer that tells how things are', () => {
  it.each(READ_ONLY)('takes no notice: %s', (answer) => {
    expect(notices(answer, READ)).toEqual([]);
  });

  it.each([
    'QA Base ya está creada y funcionando. No he cambiado nada.',
    'Se ha creado el cliente hace un mes; no se ha modificado nada.',
    'The item has been created before. I haven’t changed anything.',
    'The item has been created before. Nothing has been changed.',
  ])('a denial of any change takes no notice even with nothing read: %s', (answer) => {
    expect(notices(answer)).toEqual([]);
  });
});

describe('a change told as done after a read is still a claim', () => {
  it('when the answer says it is done, or «now»', () => {
    for (const answer of [
      'Listo, QA Base ya está creada.',
      '¡Hecho! El cliente ya está registrado.',
      'Ahora ya está guardado el precio.',
      'He creado el cliente; ya está registrado.',
      'The customer is now registered.',
    ]) {
      expect(notices(answer, READ), answer).toEqual(['claimed_change']);
    }
  });

  it('when nothing was read, a read failed, or a write was tried and did not go through', () => {
    expect(notices('El cliente ya está registrado.'), 'nothing read').toEqual(['claimed_change']);
    expect(notices('El cliente ya está registrado.', [ran('error', 'query')]), 'read failed').toEqual(['claimed_change']);
    expect(notices('El cliente ya está registrado.', [...READ, declined('cancelled')]), 'cancelled').toEqual(['claimed_change']);
  });

  it('a relative clause still tells how a record is when nothing was read', () => {
    expect(notices('El nombre del negocio, que ya está registrado como Bar Pepe, sale arriba.')).toEqual([]);
  });

  it('a denial of only part of the change leaves the claim standing', () => {
    for (const answer of [
      'He creado el cliente. No he cambiado nada más.',
      'He creado el cliente y no he cambiado nada de lo demás.',
      'He creado el cliente y no he cambiado nada.',
      'I created the customer. I have not changed anything else.',
      'Nothing was changed in the list, but I have created the customer.',
    ]) {
      expect(notices(answer, READ), answer).toEqual(['claimed_change']);
    }
  });

  it('what the assistant says it did itself stays a claim whatever the answer denies after', () => {
    for (const answer of [
      'He creado el cliente Ana López. No he cambiado nada.',
      'He creado el cliente Ana López. Aparte de eso, no he cambiado nada.',
      'He guardado el precio, no he cambiado nada.',
      'I have created the customer. Other than that, nothing was changed.',
    ]) {
      expect(notices(answer, READ), answer).toEqual(['claimed_change']);
      expect(notices(answer), answer).toEqual(['claimed_change']);
    }
  });

  it('a denial silences nothing when a write was tried and did not go through', () => {
    const answer = 'Updated the price to 1.50. Apart from that, nothing was changed.';
    expect(notices(answer, [declined('cancelled')])).toEqual(['claimed_change']);
  });
});
