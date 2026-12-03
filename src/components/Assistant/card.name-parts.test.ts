// A part of a person's name on a normal write's line: «Batería Llorente» alone does not say that it is the surname, nor
// that the first name stays.
import { describe, expect, it } from 'vitest';

import { type AssistantCard, type AssistantField, cardLine } from './card';

const opts = { locale: 'es', t: (key: string) => key };
const datum = (name: string, label: string, value: unknown, kind: AssistantField['kind'] = 'text'): AssistantField => ({ name, label, kind, value });
const line = (...fields: AssistantField[]) => {
  const card: AssistantCard = {
    operation: 'accounts.profile.update',
    app: 'accounts',
    app_name: 'Cuenta',
    action: 'update',
    risk: 'normal',
    fields,
    count: null,
    confirm_word: '',
    blocked: false,
  };
  return cardLine(card, opts);
};

describe('a part of a person’s name', () => {
  it('says which one it is, also first', () => {
    expect(line(datum('last_name', 'Apellidos', 'Batería Llorente'))).toBe('Apellidos: Batería Llorente');
    expect(line(datum('first_name', 'Nombre', 'Enrique'))).toBe('Nombre: Enrique');
    expect(line(datum('first_name', 'Nombre', 'Enrique'), datum('last_name', 'Apellidos', 'Gómez'))).toBe('Nombre: Enrique · Apellidos: Gómez');
  });

  it('one the write clears shows as a dash; one it does not change (null) is left out', () => {
    expect(line(datum('last_name', 'Apellidos', '', 'empty'))).toBe('Apellidos: —');
    expect(line(datum('first_name', 'Nombre', 'Ana'), datum('last_name', 'Apellidos', '', 'empty'))).toBe('Nombre: Ana · Apellidos: —');
    expect(line(datum('first_name', 'Nombre', null, 'empty'), datum('last_name', 'Apellidos', 'Ruiz'))).toBe('Apellidos: Ruiz');
  });
});
