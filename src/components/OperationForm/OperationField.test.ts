import { IonInput, IonSelectOption, IonTextarea } from '@ionic/vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import type { LiveClient } from '../../sdk/live-client';
import { LIVE_CLIENT_KEY } from '../../sdk/live-client';
import { settle } from '../__tests__/settle';
import { Combo, type ComboSearch } from '../Combo';
import { DecimalInput } from '../DecimalInput';
import { MoneyInput } from '../MoneyInput';
import OperationField from './OperationField.vue';
import type { OperationFieldValue, OperationFormField } from './types';

function field(name: string, said: Partial<OperationFormField> = {}): OperationFormField {
  return {
    name,
    label: `${name} label`,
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

const call = vi.fn();
const CLIENT = { api: { call } } as unknown as LiveClient;
const EURO = { currency: 'EUR', decimals: 2 };

let wrapper: VueWrapper | undefined;

async function setup(one: OperationFormField, props: Record<string, unknown> = {}) {
  const sent: (OperationFieldValue | undefined)[] = [];
  wrapper = mount(OperationField, {
    props: {
      field: one,
      testid: `record-form-${one.name}`,
      'onUpdate:modelValue': (value: OperationFieldValue | undefined) => {
        sent.push(value);
        void wrapper!.setProps({ modelValue: value });
      },
      ...props,
    },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })], provide: { [LIVE_CLIENT_KEY as symbol]: CLIENT } },
  });
  await settle();
  return { wrapper, sent };
}

const control = (testid: string) => document.querySelector<HTMLElement & Record<string, unknown>>(`[data-testid="${testid}"]`);

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  call.mockReset();
  document.body.replaceChildren();
});

describe('OperationField', () => {
  it('types a long text in several lines that grow, up to the length the server takes', async () => {
    const { wrapper, sent } = await setup(field('notes', { kind: 'textarea', max_length: 10000 }));
    const notes = wrapper.findComponent(IonTextarea);
    expect(notes.props()).toMatchObject({ autoGrow: true, maxlength: 10000, label: 'notes label', name: 'notes' });
    notes.vm.$emit('ionInput', { detail: { value: 'Prefers the window table' } });
    await settle();
    expect(sent).toEqual(['Prefers the window table']);
  });

  it('types an email and a phone with their own keyboards, never filled in by the browser, and says how a phone is read', async () => {
    await setup(field('email', { kind: 'email' }));
    expect([control('record-form-email')?.type, control('record-form-email')?.inputmode]).toEqual(['email', 'email']);
    expect(control('record-form-email')?.autocomplete).toBe('off');
    wrapper!.unmount();
    await setup(field('phone', { kind: 'phone', hint: 'With no prefix it is read as a number of this country.' }));
    const phone = control('record-form-phone');
    expect([phone?.type, phone?.inputmode, phone?.autocomplete]).toEqual(['tel', 'tel', 'off']);
    expect(phone?.helperText).toBe('With no prefix it is read as a number of this country.');
  });

  it('types an amount in the money it is given, as typed', async () => {
    const { wrapper } = await setup(field('price', { kind: 'money' }), { modelValue: '12,50', money: EURO });
    expect(wrapper.findComponent(MoneyInput).props()).toMatchObject({
      money: EURO,
      label: 'price label',
      modelValue: '12,50',
      testid: 'record-form-price',
    });
  });

  it('reads a figure with its thousands, and a whole number as one', async () => {
    const { wrapper } = await setup(field('stock', { kind: 'number' }));
    expect(wrapper.findComponent(DecimalInput).props()).toMatchObject({ thousands: true, whole: false });
    wrapper.unmount();
    const whole = await setup(field('seats', { kind: 'integer' }));
    expect(whole.wrapper.findComponent(DecimalInput).props('whole')).toBe(true);
  });

  it('keeps a stored choice that is no longer among its options, until another is chosen', async () => {
    const options = [{ value: 'walk_in', label: 'Walk-in' }];
    const { wrapper } = await setup(field('source', { kind: 'choice', options }), { modelValue: 'import' });
    expect(wrapper.findAllComponents(IonSelectOption).map((option) => option.text())).toEqual(['Walk-in', 'import']);
  });

  it('searches the record a field names among the records of its list, and keeps the one picked', async () => {
    call.mockResolvedValue({ rows: [{ id: 'g1', name: 'VIP', description: '' }] });
    const search = { read: 'customer.group.list', value: 'id', label: 'name' };
    const { wrapper, sent } = await setup(field('group', { kind: 'reference', search }));
    const combo = wrapper.findComponent(Combo);
    const searched = combo.props('search') as ComboSearch;

    await expect(searched('vi')).resolves.toEqual([{ id: 'g1', label: 'VIP' }]);
    expect(call).toHaveBeenCalledWith('customer.group.list', { search: 'vi', limit: 50 });
    await searched(' ');
    expect(call).toHaveBeenLastCalledWith('customer.group.list', { limit: 50 });

    combo.vm.$emit('update:modelValue', { id: 'g1', label: 'VIP' });
    await settle();
    expect(sent).toEqual(['g1']);
    expect(wrapper.findComponent(Combo).props('modelValue')).toEqual({ id: 'g1', label: 'VIP' });
  });

  it('names the record a value names by what the page says of it, and clears it to nothing', async () => {
    const search = { read: 'customer.group.list', value: 'id', label: 'name' };
    const { wrapper, sent } = await setup(field('group', { kind: 'reference', search }), { modelValue: 'g1', recordLabel: 'VIP' });
    expect(wrapper.findComponent(Combo).props('modelValue')).toEqual({ id: 'g1', label: 'VIP' });
    wrapper.findComponent(Combo).vm.$emit('update:modelValue', null);
    await settle();
    expect(sent).toEqual(['']);
    expect(wrapper.findComponent(Combo).props('modelValue')).toBeNull();
  });

  it('says the server refusal under a text, marked', async () => {
    const { wrapper } = await setup(field('name'), { error: 'Fill in this field.' });
    expect(control('record-form-name')?.errorText).toBe('Fill in this field.');
    expect(wrapper.findComponent(IonInput).classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
  });
});
