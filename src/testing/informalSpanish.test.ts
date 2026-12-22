import { describe, expect, it } from 'vitest';

import { addressesAsUsted, formalMessages } from './informalSpanish';

describe('addressesAsUsted', () => {
  it('catches «usted», the thanks of a shop counter and a command with its pronoun at the end, in any case', () => {
    for (const text of ['¿Está usted seguro?', 'USTEDES PRIMERO', 'Gracias por su compra', 'gracias por sus pedidos', 'Asegúrese de que hay papel', 'Inténtelo más tarde']) {
      expect(addressesAsUsted(text), text).toBe(true);
    }
  });

  it('catches a command that opens a sentence or a text in capitals, and one after «por favor»', () => {
    for (const text of ['Introduzca el código', '- Seleccione una opción -', 'Papel agotado. Cambie el rollo.', 'INTRODUZCA EL PIN', 'Por favor, introduzca el código']) {
      expect(addressesAsUsted(text), text).toBe(true);
    }
  });

  it('leaves «tú», the same verb in the third person and a word that starts like a command alone', () => {
    for (const text of ['Gracias por tu compra', 'INTRODUCE EL PIN', 'Permitir que la clienta cancele su cita', 'Cuenta igual, elija lo que elija.', 'Pulsera de evento', 'Cierre de caja']) {
      expect(addressesAsUsted(text), text).toBe(false);
    }
  });

  it('leaves «su» alone, also opening a sentence: it is «its», «her» and «their» too', () => {
    for (const text of ['Di qué cliente: su id, o su nombre.', 'Su categoría fiscal no está activa en Impuestos.', 'Sus pasos usan permisos que no pide.']) {
      expect(addressesAsUsted(text), text).toBe(false);
    }
  });
});

describe('formalMessages', () => {
  it('names each message that addresses the person as «usted», by its key, and no other', () => {
    const messages = new Map([
      ['shop.thanks', 'Gracias por su compra'],
      ['shop.title', 'Productos'],
      ['shop.count', 'Te queda {n} intento | Quedan {n} intentos. Vuelva a intentarlo.'],
    ]);
    expect(formalMessages(messages)).toEqual(['shop.thanks: Gracias por su compra', 'shop.count: Te queda {n} intento | Quedan {n} intentos. Vuelva a intentarlo.']);
  });

  it('gives the same answer however often it is asked', () => {
    const messages = new Map([['a', 'Gracias por su compra'], ['b', 'INTRODUZCA EL PIN']]);
    expect(formalMessages(messages)).toEqual(formalMessages(messages));
    expect(formalMessages(messages)).toHaveLength(2);
  });
});
