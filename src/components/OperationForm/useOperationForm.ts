import { computed, type ComputedRef, type MaybeRefOrGetter, type Ref, shallowRef, toRef, toValue, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { useLiveClient } from '../../sdk/live-client';
import { readOperationForm } from './config';
import { type OperationRules, operationRules } from './operationRules';
import type { OperationFormModel } from './types';

export type OperationFormStatus = 'loading' | 'ready' | 'error';

export interface UseOperationForm {
  model: Readonly<Ref<OperationFormModel | undefined>>;
  status: Readonly<Ref<OperationFormStatus>>;
  error: Readonly<Ref<unknown>>;
  rules: ComputedRef<OperationRules>;
  retry(): void;
}

/** The form of `operation` as its server describes it, in the page's language, and the rules read from it. Read as the
 *  component is set up, so a dialog that opens later already has it. */
export function useOperationForm(operation: MaybeRefOrGetter<string>): UseOperationForm {
  const client = useLiveClient();
  const { locale } = useI18n();
  const model = shallowRef<OperationFormModel>();
  const status = shallowRef<OperationFormStatus>('loading');
  const error = shallowRef<unknown>(null);
  let asked = 0;

  async function read(): Promise<void> {
    const mine = ++asked;
    status.value = 'loading';
    error.value = null;
    try {
      const answer = await readOperationForm(client, toValue(operation), locale.value);
      if (mine !== asked) return;
      model.value = answer;
      status.value = 'ready';
    } catch (failure) {
      if (mine !== asked) return;
      error.value = failure;
      status.value = 'error';
    }
  }

  watch([() => toValue(operation), locale], () => void read(), { immediate: true });

  return { model, status, error, rules: computed(() => operationRules(model.value)), retry: () => void read() };
}

/** A model already at hand (fields a page builds itself, as the business's own fields of a record) as a form that is
 *  ready, for `OperationFields` to paint; it follows `model` as it changes. */
export function operationFormOf(model: MaybeRefOrGetter<OperationFormModel>): UseOperationForm {
  const held = toRef(model);
  return {
    model: held,
    status: shallowRef<OperationFormStatus>('ready'),
    error: shallowRef<unknown>(null),
    rules: computed(() => operationRules(held.value)),
    retry: () => undefined,
  };
}
