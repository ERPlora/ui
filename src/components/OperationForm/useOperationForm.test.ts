import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { createShellI18n } from '../../shell/i18n';
import type { LiveClient } from '../../sdk/live-client';
import { LIVE_CLIENT_KEY } from '../../sdk/live-client';
import { settle } from '../__tests__/settle';
import { configureOperationForms } from './config';
import type { OperationFormModel } from './types';
import { operationFormOf, type UseOperationForm, useOperationForm } from './useOperationForm';

const CLIENT = { deviceId: 'device' } as unknown as LiveClient;

function model(operation: string, label = 'Name'): OperationFormModel {
  return {
    operation,
    fields: [
      {
        name: 'name',
        label,
        kind: 'text',
        required: true,
        min_length: 1,
        max_length: 255,
        minimum: null,
        maximum: null,
        options: [],
        placeholder: '',
        default: null,
        hint: '',
        search: null,
      },
    ],
  };
}

function withForm(operation: string | (() => string), locale: 'en' | 'es' = 'en'): UseOperationForm {
  let form: UseOperationForm | undefined;
  mount(
    defineComponent({
      setup() {
        form = useOperationForm(operation);
        return () => h('div');
      },
    }),
    { global: { plugins: [createShellI18n({ locale })], provide: { [LIVE_CLIENT_KEY as symbol]: CLIENT } } },
  );
  return form!;
}

describe('useOperationForm', () => {
  const load = vi.fn<(client: LiveClient, operation: string, language: string) => Promise<OperationFormModel>>();

  beforeEach(() => {
    load.mockReset();
    load.mockImplementation(async (_client, operation) => model(operation));
    configureOperationForms({ load });
  });

  it('reads the model of the operation with the page client, and its rules once it is there', async () => {
    const form = withForm('tax.category.create');
    expect(form.status.value).toBe('loading');
    expect(form.rules.value.required('name')).toBe(false);

    await settle();

    expect(load).toHaveBeenCalledWith(CLIENT, 'tax.category.create', 'en');
    expect(form.status.value).toBe('ready');
    expect(form.model.value?.operation).toBe('tax.category.create');
    expect([form.rules.value.required('name'), form.rules.value.maxLength('name')]).toEqual([true, 255]);
  });

  it('reads each operation once per language, however many forms ask for it', async () => {
    withForm('tax.category.create');
    withForm('tax.category.create');
    await settle();
    withForm('tax.category.create');
    withForm('tax.category.create', 'es');
    await settle();

    expect(load.mock.calls.map(([, operation, language]) => [operation, language])).toEqual([
      ['tax.category.create', 'en'],
      ['tax.category.create', 'es'],
    ]);
  });

  it('says a failed read, and reads it again on retry', async () => {
    load.mockRejectedValueOnce(new Error('offline'));
    const form = withForm('tax.alias.create');
    await settle();
    expect(form.status.value).toBe('error');
    expect((form.error.value as Error).message).toBe('offline');

    form.retry();
    expect(form.status.value).toBe('loading');
    await settle();

    expect(form.status.value).toBe('ready');
    expect(form.error.value).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('follows the operation it is given', async () => {
    const operation = ref('tax.category.create');
    const form = withForm(() => operation.value);
    await settle();
    operation.value = 'tax.alias.create';
    await settle();

    expect(form.model.value?.operation).toBe('tax.alias.create');
  });

  it('says it cannot read any model while the host has not said how', async () => {
    configureOperationForms(undefined);
    const form = withForm('tax.category.create');
    await settle();

    expect(form.status.value).toBe('error');
    expect(String(form.error.value)).toContain('configureOperationForms');
  });
});

describe('operationFormOf', () => {
  it('gives a model already at hand as a form that is ready, and follows it as it changes', () => {
    const held = ref(model('customer.customer.update'));
    const form = operationFormOf(held);
    expect([form.status.value, form.model.value?.operation, form.rules.value.required('name')]).toEqual(['ready', 'customer.customer.update', true]);
    held.value = { operation: 'customer.customer.update', fields: [] };
    expect(form.rules.value.names()).toEqual([]);
  });
});
