import { describe, expect, it } from 'vitest';

import { operationRules } from './operationRules';
import type { OperationFormField, OperationFormModel } from './types';

function field(name: string, said: Partial<OperationFormField> = {}): OperationFormField {
  return {
    name,
    label: name,
    kind: 'text',
    required: false,
    min_length: null,
    max_length: null,
    minimum: null,
    maximum: null,
    options: [],
    placeholder: '',
    default: null,
    hint: '',
    search: null,
    ...said,
  };
}

const MODEL: OperationFormModel = {
  operation: 'tax.rule.create',
  fields: [
    field('country_code', { kind: 'choice', required: true, options: [{ value: 'ES', label: 'Spain' }] }),
    field('region_code', { max_length: 6 }),
    field('rate_pct', { kind: 'number', required: true, minimum: 0, maximum: 100 }),
    field('valid_from', { kind: 'date' }),
  ],
};

describe('operationRules', () => {
  const rules = operationRules(MODEL);

  it('says each field the model has, and nothing of one it has not', () => {
    expect(rules.field('region_code')?.max_length).toBe(6);
    expect(rules.field('nothing')).toBeUndefined();
    expect(rules.names()).toEqual(['country_code', 'region_code', 'rate_pct', 'valid_from']);
  });

  it('says which fields are required and the limits of each, none where the model gives none', () => {
    expect([rules.required('country_code'), rules.required('region_code'), rules.required('nothing')]).toEqual([true, false, false]);
    expect([rules.maxLength('region_code'), rules.maxLength('rate_pct')]).toEqual([6, undefined]);
    expect([rules.minimum('rate_pct'), rules.maximum('rate_pct'), rules.minimum('region_code')]).toEqual([0, 100, undefined]);
    expect(rules.minLength('region_code')).toBeUndefined();
  });

  it('gives the options of a closed list, in the order the server gives them', () => {
    expect(rules.options('country_code')).toEqual([{ value: 'ES', label: 'Spain' }]);
    expect(rules.options('region_code')).toEqual([]);
  });

  it('marks as missing the required fields still empty, also one nothing was typed in yet', () => {
    expect(rules.missing({ country_code: '', region_code: '', rate_pct: ' ', valid_from: '' })).toEqual({ country_code: '', rate_pct: '' });
    expect(rules.missing({ country_code: 'ES', rate_pct: '7' })).toEqual({});
    expect(rules.missing({ region_code: 'ES-CN' })).toEqual({ country_code: '', rate_pct: '' });
  });

  it('starts a form blank: each field with its default, a text or a day empty and a switch off', () => {
    const blank = operationRules({
      operation: 'x.y.create',
      fields: [field('name'), field('source', { kind: 'choice', default: 'learned' }), field('active', { kind: 'switch' }), field('day', { kind: 'date' })],
    }).blank();
    expect(blank).toEqual({ name: '', source: 'learned', active: false, day: '' });
  });

  it('sends each text without the spaces around it, and leaves out a number, a day or a choice left empty', () => {
    expect(rules.sent({ country_code: '', region_code: ' ES-CN ', rate_pct: '', valid_from: '' })).toEqual({ region_code: 'ES-CN' });
    expect(rules.sent({ region_code: '', rate_pct: '7', extra: ' kept ' })).toEqual({ region_code: '', rate_pct: '7', extra: 'kept' });
  });

  it('marks as missing a text the server takes at least one character of, left empty, and not one the form does not send', () => {
    const edit = operationRules({ operation: 'x.y.update', fields: [field('name', { min_length: 1 }), field('city')] });
    expect(edit.missing({ name: '', city: '' })).toEqual({ name: '' });
    expect(edit.missing({ name: 'Ana', city: '' })).toEqual({});
    expect(edit.missing({ city: '' })).toEqual({});
  });

  it('never marks an optional record, choice or number left empty, which is not sent, whatever length a text of it takes', () => {
    const optional = operationRules({
      operation: 'x.y.create',
      fields: [field('name', { required: true, min_length: 1 }), field('tax_category_key', { kind: 'reference', min_length: 1 })],
    });
    expect(optional.missing({ name: 'Wines', tax_category_key: '' })).toEqual({});
    expect(optional.sent({ name: 'Wines', tax_category_key: '' })).toEqual({ name: 'Wines' });
  });

  it('sends a number as the server reads it, with its thousands as the page writes them, and an amount in minor units', () => {
    const figures = operationRules({
      operation: 'x.y.create',
      fields: [field('seats', { kind: 'integer' }), field('stock', { kind: 'number' }), field('price', { kind: 'money' }), field('group', { kind: 'reference' })],
    });
    const money = { currency: 'EUR', decimals: 2 };
    expect(figures.sent({ seats: '1.000', stock: '1.250,75', price: '12,50', group: '' }, { locale: 'es', money })).toEqual({
      seats: 1000,
      stock: '1250.75',
      price: 1250,
    });
    expect(figures.sent({ seats: 'tres', stock: 'x', price: 'y', group: 'g1' }, { locale: 'es', money })).toEqual({
      seats: 'tres',
      stock: 'x',
      price: 'y',
      group: 'g1',
    });
  });

  it('says nothing is required nor limited while there is no model yet', () => {
    const none = operationRules(undefined);
    expect([none.required('country_code'), none.maxLength('region_code'), none.names()]).toEqual([false, undefined, []]);
    expect(none.missing({ country_code: '' })).toEqual({});
  });
});
