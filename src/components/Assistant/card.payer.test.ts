// The billing details of who pays, on a normal write's line: one sent as an empty text is cleared, so the line says it
// before the person accepts; one left as it is (null) is left out.
import { describe, expect, it } from 'vitest';

import { type AssistantCard, type AssistantField, cardLine } from './card';

const opts = { locale: 'es', t: (key: string) => key };
const business: AssistantField = { name: 'hub_id', label: 'Negocio', kind: 'text', value: 'Bar Lena' };
const line = (fields: AssistantField[], action = 'update') => {
  const card: AssistantCard = {
    operation: 'hubs.billing_profile.update',
    app: 'hubs',
    app_name: 'Facturación',
    action,
    risk: 'normal',
    fields: [business, ...fields],
    count: null,
    confirm_word: '',
    blocked: false,
  };
  return cardLine(card, opts);
};
const empty = (name: string, label: string, value: '' | null = ''): AssistantField => ({ name, label, kind: 'empty', value });

describe('the billing details of who pays', () => {
  it.each([
    ['billing_name', 'Razón social'],
    ['tax_id', 'NIF'],
    ['billing_address', 'Dirección'],
    ['billing_city', 'Ciudad'],
    ['billing_postal_code', 'Código postal'],
    ['billing_country', 'País'],
    ['billing_email', 'Correo de facturación'],
  ])('%s sent empty shows as a dash', (name, label) => {
    expect(line([empty(name, label)])).toBe(`Bar Lena · ${label}: —`);
  });

  it('one that does not change (null) is left out, beside the one that does', () => {
    const email: AssistantField = { name: 'billing_email', label: 'Correo de facturación', kind: 'text', value: 'a@example.com' };
    expect(line([email, empty('tax_id', 'NIF', null)])).toBe('Bar Lena · Correo de facturación: a@example.com');
  });

  it('any other datum sent empty is left out, as before', () => {
    expect(line([empty('note', 'Nota')])).toBe('Bar Lena');
  });

  it('a new record clears nothing: its empty tax ID is left out', () => {
    expect(line([empty('tax_id', 'NIF')], 'create')).toBe('Bar Lena');
  });
});
