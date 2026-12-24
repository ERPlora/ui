import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import * as components from '../index';
import { useRefusal } from './refusal';
import { isAbout } from './refusedNames';
import type { FormModalError } from './types';

const BY_FIELDS: FormModalError = {
  code: 'invalid_payload',
  message: 'Check the highlighted details.',
  status: 422,
  fields: { email: 'Enter a valid email address.', name: 'This field is required.' },
};

function setup(initial: FormModalError | null = null, onRefusal?: (refused: boolean) => void) {
  const error = shallowRef<FormModalError | null>(initial);
  const scope = effectScope();
  const refusal = scope.run(() => useRefusal(error, { onRefusal }))!;
  return { error, refusal, scope };
}

describe('useRefusal', () => {
  it('is in @erplora/ui/components, for the pages’ own forms', () => {
    expect(components.useRefusal).toBe(useRefusal);
  });

  it('says nothing without a refusal', () => {
    const { refusal } = setup();
    expect([refusal.showsError.value, refusal.fieldErrors.value, refusal.refusedFields.value]).toEqual([false, {}, {}]);
  });

  it('says the refusal: its notice and every field’s message', () => {
    const { refusal } = setup(BY_FIELDS);
    expect(refusal.showsError.value).toBe(true);
    expect(refusal.fieldErrors.value).toEqual(BY_FIELDS.fields);
  });

  it('a change takes away the notice of a refusal by fields, and the fields keep their messages', () => {
    const { refusal } = setup(BY_FIELDS);
    refusal.changed();
    expect(refusal.showsError.value).toBe(false);
    expect(refusal.fieldErrors.value).toEqual(BY_FIELDS.fields);
  });

  it('changing a refused field takes its message away, and nobody else’s', () => {
    const { refusal } = setup(BY_FIELDS);
    refusal.changed('email');
    expect(refusal.showsError.value).toBe(false);
    expect(refusal.fieldErrors.value).toEqual({ name: 'This field is required.' });
    expect(refusal.refusedFields.value).toEqual(BY_FIELDS.fields);
  });

  it('a refused key is about a field when it is the field or an item of the list typed in it, not a field of a row', () => {
    expect(['send_to', 'send_to.2', 'send_to.2.name', 'send_tomorrow', 'send'].map((key) => isAbout(key, 'send_to'))).toEqual([true, true, false, false, false]);
  });

  it('changing a field takes only its own reason: whether its items go is for whoever sees the form', () => {
    const { refusal } = setup({ ...BY_FIELDS, fields: { days: 'Add a working day.', 'days.1': 'Start before the end.' } });
    refusal.changed('days');
    expect(refusal.fieldErrors.value).toEqual({ 'days.1': 'Start before the end.' });
  });

  it('an item with a control of its own goes alone', () => {
    const { refusal } = setup({ ...BY_FIELDS, fields: { 'phones.0': 'Not a phone.', 'phones.1': 'Not a phone.' } });
    refusal.changed('phones.1');
    expect(refusal.fieldErrors.value).toEqual({ 'phones.0': 'Not a phone.' });
  });

  it('a field the refusal does not name changes nothing of the others', () => {
    const { refusal } = setup(BY_FIELDS);
    refusal.changed('phone');
    expect(refusal.fieldErrors.value).toEqual(BY_FIELDS.fields);
  });

  it('the reason of the whole form stays until something changes, though no field is it', () => {
    const { refusal } = setup({ ...BY_FIELDS, fields: { __all__: 'The dates overlap.', email: 'Enter a valid email address.' } });
    expect([refusal.showsError.value, refusal.fieldErrors.value.__all__]).toEqual([true, 'The dates overlap.']);
    refusal.changed('phone');
    expect(refusal.showsError.value).toBe(false);
    expect(refusal.fieldErrors.value).toEqual({ email: 'Enter a valid email address.' });
  });

  it('a refusal without fields goes as soon as something changes, and a new try says it again', () => {
    const { refusal } = setup({ code: 'conflict', message: 'More than what is left.', status: 409 });
    expect(refusal.showsError.value).toBe(true);
    refusal.changed();
    expect(refusal.showsError.value).toBe(false);
    refusal.sayItAllAgain();
    expect(refusal.showsError.value).toBe(true);
  });

  it('a new try says it all again', () => {
    const { refusal } = setup(BY_FIELDS);
    refusal.changed('email');
    refusal.sayItAllAgain();
    expect(refusal.showsError.value).toBe(true);
    expect(refusal.fieldErrors.value).toEqual(BY_FIELDS.fields);
  });

  it('a new refusal says it all again, and says so', async () => {
    const onRefusal = vi.fn();
    const { error, refusal } = setup(BY_FIELDS, onRefusal);
    refusal.changed('email');
    error.value = { ...BY_FIELDS, fields: { email: 'This email is taken.' } };
    await nextTick();
    expect(refusal.showsError.value).toBe(true);
    expect(refusal.fieldErrors.value).toEqual({ email: 'This email is taken.' });
    expect(onRefusal).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('the same refusal painted again is no new refusal: what was corrected stays corrected', async () => {
    const onRefusal = vi.fn();
    const { error, refusal } = setup(BY_FIELDS, onRefusal);
    refusal.changed('email');
    error.value = { ...BY_FIELDS, fields: { ...BY_FIELDS.fields } };
    await nextTick();
    expect(refusal.fieldErrors.value).toEqual({ name: 'This field is required.' });
    expect(onRefusal).not.toHaveBeenCalled();
  });

  it('the refusal going away says so too', async () => {
    const onRefusal = vi.fn();
    const { error, refusal } = setup(BY_FIELDS, onRefusal);
    error.value = null;
    await nextTick();
    expect([refusal.showsError.value, refusal.fieldErrors.value]).toEqual([false, {}]);
    expect(onRefusal).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('takes a getter too, and stops following it with its scope', async () => {
    const onRefusal = vi.fn();
    const source = shallowRef<FormModalError | null>(null);
    const scope = effectScope();
    const refusal = scope.run(() => useRefusal(() => source.value, { onRefusal }))!;
    source.value = BY_FIELDS;
    await nextTick();
    expect(refusal.fieldErrors.value).toEqual(BY_FIELDS.fields);
    scope.stop();
    source.value = null;
    await nextTick();
    expect(onRefusal).toHaveBeenCalledExactlyOnceWith(true);
  });
});
