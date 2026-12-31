import { describe, expect, it } from 'vitest';

import { textParts } from './textParts';

const whole = (text: string) => textParts(text).filter((part) => part.whole).map((part) => part.text);

describe('textParts: what of a text may wrap and what reads as one datum', () => {
  it('a sale number joined by a hyphen is one piece, the words before it another', () => {
    expect(textParts('Ajustar la propina de 20261231-0005')).toEqual([
      { text: 'Ajustar la propina de ', whole: false },
      { text: '20261231-0005', whole: true },
    ]);
  });

  it('a code in the middle keeps what is glued to it, and the words around it wrap as they are', () => {
    expect(textParts('¿Marcar F2026-000001 como pagada?')).toEqual([
      { text: '¿Marcar ', whole: false },
      { text: 'F2026-000001', whole: true },
      { text: ' como pagada?', whole: false },
    ]);
    expect(textParts('Anular la venta «20261231-0002»')).toEqual([
      { text: 'Anular la venta ', whole: false },
      { text: '«20261231-0002»', whole: true },
    ]);
  });

  it('each code of a text is a piece of its own', () => {
    expect(whole('TSK-20261209-0002 — 20261231-0005')).toEqual(['TSK-20261209-0002', '20261231-0005']);
    expect(whole('P-2026-0001 · FACT-2026-000004')).toEqual(['P-2026-0001', 'FACT-2026-000004']);
    expect(whole('Session detail · S-261231-0001')).toEqual(['S-261231-0001']);
  });

  it('a word joined by a hyphen, a number with no hyphen and a lone dash may wrap, as print breaks them', () => {
    for (const text of ['Editar María Fernández-Villaverde', 'Mesa 12', 'Cerrar sesión · 7', 'Turno 12:00 - 14:00', 'Invite to Bakery']) {
      expect(textParts(text), text).toEqual([{ text, whole: false }]);
    }
  });

  it('an amount and a date with no hyphen need no piece: no browser breaks a line inside them', () => {
    for (const text of ['Cobrar 1.177,61\u00A0€ a la mesa', 'Cierre del 31/12/2026', 'Devolver -12,00\u00A0€']) {
      expect(textParts(text), text).toEqual([{ text, whole: false }]);
    }
  });

  it('a date in figures joined by hyphens is one piece', () => {
    expect(whole('Cierre del 2026-12-31')).toEqual(['2026-12-31']);
  });

  it('a no-break space keeps joining what it joins: only a space where a line may break cuts the text', () => {
    expect(whole('Pesa 5-10\u00A0kg')).toEqual(['5-10\u00A0kg']);
    expect(whole('Pesa 5-10\u202Fkg')).toEqual(['5-10\u202Fkg']);
  });

  it('put together again, the pieces are the text, spaces and line breaks included', () => {
    const text = '  Void of\n Receipt  TICKET-2026-000004 ';
    expect(textParts(text).map((part) => part.text).join('')).toBe(text);
  });

  it('an empty text has nothing to draw', () => {
    expect(textParts('')).toEqual([]);
  });
});
