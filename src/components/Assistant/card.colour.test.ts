import { describe, expect, it } from 'vitest';

import { type AssistantCard, type AssistantField, cardLine, cardParts } from './card';
import { assistantMessages } from './messages';

const { es } = assistantMessages;

const said = {
  locale: 'es-ES',
  money: { currency: 'EUR', decimals: 2 },
  t: (key: string) => String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], es)),
};

const MEMBER: AssistantField = { name: 'member', label: 'Miembro del personal', kind: 'text', value: 'Ana Martín' };
const PURPLE: AssistantField = { name: 'color', label: 'Color', kind: 'text', value: '#800080', colour: true };

function staffCard(fields: AssistantField[]): AssistantCard {
  return {
    operation: 'staff.member.update',
    app: 'staff',
    app_name: 'Personal',
    action: 'update',
    risk: 'normal',
    fields,
    count: null,
    confirm_word: '',
    blocked: false,
  };
}

// A professional's colour in the agenda reached the card as «Color: #800080»: the form writes the code beside its
// swatch, and so does the card.
describe('a colour on the one line of a normal write', () => {
  it('goes by its name and its code, with the colour whose swatch the line paints beside it', () => {
    expect(cardParts(staffCard([MEMBER, PURPLE]), said)).toEqual([
      { text: 'Ana Martín' },
      { text: 'Color: #800080', colour: '#800080' },
    ]);
    expect(cardLine(staffCard([MEMBER, PURPLE]), said)).toBe('Ana Martín · Color: #800080');
  });

  it('first on the line, it still goes by its name: a code alone says nothing of which datum it is', () => {
    expect(cardParts(staffCard([PURPLE]), said)).toEqual([{ text: 'Color: #800080', colour: '#800080' }]);
  });

  it('a text the server does not mark a colour paints no swatch, though it looks like one (a ticket «#100234»)', () => {
    const ticket: AssistantField = { name: 'reference', label: 'Referencia', kind: 'text', value: '#100234' };
    expect(cardParts(staffCard([MEMBER, ticket]), said)).toEqual([{ text: 'Ana Martín' }, { text: 'Referencia: #100234' }]);
  });
});
