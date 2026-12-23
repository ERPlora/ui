import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { missingOf, useMissingFields } from './missingFields';

describe('missingOf', () => {
  it('names, in order, the fields with nothing written, nothing chosen or a condition not met', () => {
    expect(missingOf({ name: '  ', customer: null, tax: undefined, lines: false, time: '' })).toEqual({ name: '', customer: '', tax: '', lines: '', time: '' });
  });

  it('a field with a value is not missing, a zero included', () => {
    expect(missingOf({ name: 'Ana', order: 0, customer: { id: '1' }, ready: true })).toEqual({});
  });

  it('takes the words of the page for a field that needs its own', () => {
    expect(missingOf({ name: '', lines: false, time: '9:00' }, { lines: 'Add a dish.', time: 'Pick a time.' })).toEqual({ name: '', lines: 'Add a dish.' });
  });
});

describe('useMissingFields', () => {
  it('a page’s own form stops on its press with the page’s words, and says each until it is filled in', () => {
    const name = ref('');
    const time = ref('');
    const refused = { message: 'Taken.', fields: { time: 'Taken.' } };
    const error = ref<typeof refused | null>(null);
    const form = useMissingFields(() => missingOf({ name: name.value, time: time.value }, { name: 'Your name?', time: 'Pick a time.' }), error);
    expect([form.refusal.value, form.stopped.value]).toEqual([null, false]);
    expect(form.stops()).toBe(true);
    const said = form.refusal.value?.fields ?? {};
    expect(said).toEqual({ name: 'Your name?', time: 'Pick a time.' });
    name.value = 'Ana';
    expect(form.stillMissing(said)).toEqual({ time: 'Pick a time.' });
    time.value = '9:00';
    error.value = refused;
    expect([form.stops(), form.stopped.value, form.refusal.value]).toEqual([false, false, refused]);
  });
});
