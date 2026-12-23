import { describe, expect, it } from 'vitest';

import { missingOf } from './missingFields';

describe('missingOf', () => {
  it('names, in order, the fields with nothing written, nothing chosen or a condition not met', () => {
    expect(missingOf({ name: '  ', customer: null, tax: undefined, lines: false, time: '' })).toEqual(['name', 'customer', 'tax', 'lines', 'time']);
  });

  it('a field with a value is not missing, a zero included', () => {
    expect(missingOf({ name: 'Ana', order: 0, customer: { id: '1' }, ready: true })).toEqual([]);
  });
});
