import { describe, expect, it } from 'vitest';

import { titleParts } from './titleParts';

describe('titleParts: what of a title may wrap and what reads as one datum', () => {
  it('a sale number joined by a hyphen is one piece, the words before it another', () => {
    expect(titleParts('Ajustar la propina de 20261231-0005')).toEqual([
      { text: 'Ajustar la propina de ', whole: false },
      { text: '20261231-0005', whole: true },
    ]);
  });

  it('a code in the middle keeps what is glued to it, and the words around it wrap as they are', () => {
    expect(titleParts('¿Marcar F2026-000001 como pagada?')).toEqual([
      { text: '¿Marcar ', whole: false },
      { text: 'F2026-000001', whole: true },
      { text: ' como pagada?', whole: false },
    ]);
    expect(titleParts('Anular la venta «20261231-0002»')).toEqual([
      { text: 'Anular la venta ', whole: false },
      { text: '«20261231-0002»', whole: true },
    ]);
  });

  it('each code of a title is a piece of its own', () => {
    expect(titleParts('TSK-20261209-0002 — 20261231-0005').filter((part) => part.whole).map((part) => part.text)).toEqual([
      'TSK-20261209-0002',
      '20261231-0005',
    ]);
  });

  it('a word joined by a hyphen, a number with no hyphen and a lone dash may wrap, as print breaks them', () => {
    for (const title of ['Editar María Fernández-Villaverde', 'Mesa 12', 'Cerrar sesión · 7', 'Turno 12:00 - 14:00', 'Invite to Bakery']) {
      expect(titleParts(title), title).toEqual([{ text: title, whole: false }]);
    }
  });

  it('an empty title has nothing to draw', () => {
    expect(titleParts('')).toEqual([]);
  });
});
