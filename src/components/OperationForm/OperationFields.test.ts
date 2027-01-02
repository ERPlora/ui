import { IonButton, IonInput, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computed, h, shallowRef } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import { settle } from '../__tests__/settle';
import { DateField, DateTimeField, TimeField } from '../DateTimeField';
import { DecimalInput } from '../DecimalInput';
import { InlineFeedback } from '../InlineFeedback';
import OperationFields from './OperationFields.vue';
import { operationRules } from './operationRules';
import type { OperationFieldValue, OperationFormField, OperationFormModel } from './types';
import type { OperationFormStatus, UseOperationForm } from './useOperationForm';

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

const MODEL: OperationFormModel = {
  operation: 'test.record.create',
  fields: [
    field('key', { required: true, max_length: 80, placeholder: 'restaurant.food' }),
    field('description', { max_length: 1000 }),
    field('seats', { kind: 'integer' }),
    field('rate', { kind: 'number', required: true }),
    field('day', { kind: 'date' }),
    field('opens', { kind: 'time' }),
    field('starts', { kind: 'datetime' }),
    field('source', {
      kind: 'choice',
      default: 'learned',
      options: [
        { value: 'learned', label: 'Learned' },
        { value: 'shipped', label: 'Shipped' },
      ],
    }),
    field('active', { kind: 'switch', default: true }),
  ],
};

function form(model: OperationFormModel | undefined, status: OperationFormStatus = 'ready', error: unknown = null): UseOperationForm {
  const held = shallowRef(model);
  return {
    model: held,
    status: shallowRef(status),
    error: shallowRef(error),
    rules: computed(() => operationRules(held.value)),
    retry: vi.fn(),
  };
}

type Values = Readonly<Record<string, OperationFieldValue | undefined>>;

let wrapper: VueWrapper | undefined;

async function setup(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const values = { value: (props.modelValue as Values | undefined) ?? {} };
  wrapper = mount(OperationFields, {
    props: {
      form: form(MODEL),
      testid: 'record-form',
      modelValue: values.value,
      'onUpdate:modelValue': (next: Values) => {
        values.value = next;
        void wrapper!.setProps({ modelValue: next });
      },
      ...props,
    },
    slots: slots as never,
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale })] },
  });
  await settle();
  return { wrapper, values };
}

const control = (testid: string) => document.querySelector<HTMLElement & Record<string, unknown>>(`[data-testid="${testid}"]`);

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.replaceChildren();
});

describe('OperationFields', () => {
  it('paints each field of the model in its order, with the control of its kind and the label the server says', async () => {
    const { wrapper } = await setup();
    const order = [...document.querySelectorAll('[data-testid^="record-form-"]')]
      .map((element) => element.getAttribute('data-testid'))
      .filter((testid) => !/-(date|time)$/.test(testid ?? ''));
    expect(order).toEqual(MODEL.fields.map(({ name }) => `record-form-${name}`));

    expect(wrapper.findAllComponents(IonInput).length).toBeGreaterThanOrEqual(2);
    expect(control('record-form-key')?.label).toBe('key label');
    expect(wrapper.findAllComponents(DecimalInput).map((one) => one.props('whole'))).toEqual([true, false]);
    expect(wrapper.findComponent(DateField).props('label')).toBe('day label');
    expect(wrapper.findComponent(TimeField).props('testid')).toBe('record-form-opens');
    expect(wrapper.findComponent(DateTimeField).props('name')).toBe('starts');
    expect(control('record-form-source')?.name).toBe('source');
    expect(wrapper.findAllComponents(IonSelectOption).map((option) => option.text())).toEqual(['Learned', 'Shipped']);
    expect(wrapper.findComponent(IonToggle).text()).toBe('active label');
  });

  it('limits a text to the length the server takes, and shows its example', async () => {
    await setup();
    expect([control('record-form-key')?.maxlength, control('record-form-description')?.maxlength]).toEqual([80, 1000]);
    expect(control('record-form-key')?.placeholder).toBe('restaurant.food');
  });

  it('says an optional text with no example is optional, in the language of the page', async () => {
    await setup();
    expect(control('record-form-description')?.placeholder).toBe('optional');
    wrapper!.unmount();
    await setup({}, {}, 'es');
    expect(control('record-form-description')?.placeholder).toBe('opcional');
  });

  it('never calls optional a text the server takes at least one character of, as the name of an edit', async () => {
    await setup({ form: form({ operation: 'test.record.update', fields: [field('name', { min_length: 1 }), field('city')] }) });
    expect([control('record-form-name')?.placeholder, control('record-form-city')?.placeholder]).toEqual([undefined, 'optional']);
  });

  it('shows the value of each field, or its default while nothing was chosen', async () => {
    await setup({ modelValue: { key: 'product.books' } });
    expect(control('record-form-key')?.value).toBe('product.books');
    expect(wrapper!.findComponent(IonSelect).props('value')).toBe('learned');
    expect(wrapper!.findComponent(IonToggle).props('checked')).toBe(true);
  });

  it('keeps what is typed, by the name of its field', async () => {
    const { wrapper, values } = await setup({ modelValue: { key: 'a' } });
    wrapper.findComponent(IonInput).vm.$emit('ionInput', { detail: { value: 'product.books' } });
    await settle();
    wrapper.findComponent(IonSelect).vm.$emit('ionChange', { detail: { value: 'shipped' } });
    await settle();
    wrapper.findComponent(IonToggle).vm.$emit('ionChange', { detail: { checked: false } });
    await settle();
    expect(values.value).toEqual({ key: 'product.books', source: 'shipped', active: false });
  });

  it('says the server refusal under its field, marked', async () => {
    const { wrapper } = await setup({ fieldErrors: { key: 'There is already a tax category with that key.', day: 'Too late.' } });
    expect(control('record-form-key')?.errorText).toBe('There is already a tax category with that key.');
    expect(wrapper.findComponent(IonInput).classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
    expect(wrapper.findComponent(DateField).props('errorText')).toBe('Too late.');
  });

  it('turns off the fields the page names, and lets the page paint a field of its own', async () => {
    const { wrapper } = await setup(
      { disabled: ['key'] },
      { 'field-source': ({ field: own, error }: { field: OperationFormField; error?: string }) => h('p', { 'data-testid': 'own' }, `${own.label}${error ?? ''}`) },
    );
    expect(control('record-form-key')?.disabled).toBe(true);
    expect(wrapper.findComponent(IonSelect).exists()).toBe(false);
    expect(wrapper.find('[data-testid=own]').text()).toBe('source label');
  });

  it('says while the form is being read, with no field yet', async () => {
    const { wrapper } = await setup({ form: form(undefined, 'loading') });
    expect(wrapper.find('[data-testid=record-form-loading]').text()).toBe('Loading the form…');
    expect(wrapper.findAllComponents(IonInput)).toHaveLength(0);
  });

  it('says when the form could not be read, and reads it again on «Retry»', async () => {
    const failed = form(undefined, 'error', new Error('The server is not answering.'));
    const { wrapper } = await setup({ form: failed }, {}, 'es');
    const notice = wrapper.findComponent(InlineFeedback);
    expect(notice.props()).toMatchObject({ tone: 'danger', heading: 'No se ha podido cargar el formulario' });
    expect(notice.text()).toContain('The server is not answering.');
    await wrapper.findComponent(IonButton).trigger('click');
    expect(failed.retry).toHaveBeenCalledOnce();
  });

  it('paints only the fields the page names, in its order', async () => {
    await setup({ only: ['rate', 'key'] });
    const order = [...document.querySelectorAll('[data-testid^="record-form-"]')].map((element) => element.getAttribute('data-testid'));
    expect(order).toEqual(['record-form-rate', 'record-form-key']);
  });

  it('lays the fields out one under another, or in a grid the page asks for', async () => {
    const { wrapper } = await setup();
    expect(wrapper.classes()).toEqual(['ep-form-fields']);
    wrapper.unmount();
    const grid = await setup({ layout: 'grid' });
    expect(grid.wrapper.classes()).toEqual(['ep-form-fields', 'ep-operation-fields--grid']);
  });

  it('says under a figure that is not one that the form cannot be sent, and lets it go once it is one', async () => {
    const { wrapper } = await setup({ modelValue: { rate: 'tres', seats: '4' } });
    const fields = wrapper.vm as unknown as { readable(): boolean };
    expect(fields.readable()).toBe(false);
    await settle();
    const [seats, rate] = wrapper.findAllComponents(DecimalInput);
    expect([seats.props('errorText'), rate.props('errorText')]).toEqual([undefined, 'Enter a number.']);
    await wrapper.setProps({ modelValue: { rate: '7,5', seats: '4' } });
    expect(fields.readable()).toBe(true);
    await settle();
    expect(wrapper.findAllComponents(DecimalInput)[1].props('errorText')).toBeUndefined();
  });

  it('says a form without a field to fill in', async () => {
    const { wrapper } = await setup({ form: form({ operation: 'test.record.close', fields: [] }) });
    expect(wrapper.find('[data-testid=record-form-empty]').text()).toBe('There is nothing to fill in.');
  });
});
