<script setup lang="ts">
// One field of an operation's form with the control of its kind, as `OperationFields` paints each. The value is the
// form's (`v-model`, as typed: a number, an amount and a day as text). A text is never filled in by the browser: a form
// is about someone else, never the person typing. A record a field names is searched among the records of its list and
// said by `recordLabel` until another is picked.
import { IonInput, IonSelect, IonSelectOption, IonTextarea, IonToggle } from '@ionic/vue';
import { computed, inject, ref, watch } from 'vue';

import { LIVE_CLIENT_KEY } from '../../sdk/live-client';
import { Combo, type ComboOption, type ComboSearch } from '../Combo';
import { DateField, DateTimeField, TimeField } from '../DateTimeField';
import { DecimalInput } from '../DecimalInput';
import type { Money } from '../format';
import { MoneyInput } from '../MoneyInput';
import type { OperationFieldValue, OperationFormField } from './types';

const value = defineModel<OperationFieldValue | undefined>();
const props = withDefaults(
  defineProps<{
    field: OperationFormField;
    testid: string;
    error?: string;
    disabled?: boolean;
    placeholder?: string;
    /** The money of an amount. */
    money?: Money;
    /** The name of the record the value names, as the page read it. */
    recordLabel?: string;
    /** A save was tried: a figure that cannot be read says so. */
    tried?: boolean;
  }>(),
  { error: undefined, disabled: false, placeholder: undefined, money: undefined, recordLabel: undefined, tried: false },
);

/** How many records a search offers at once. */
const SEARCHED = 50;
const KEYBOARDS = { email: ['email', 'email'], phone: ['tel', 'tel'] } as const;

const text = computed(() => {
  const held = value.value ?? props.field.default;
  return held === null || held === undefined ? '' : String(held);
});
const checked = computed(() => (value.value ?? props.field.default) === true);
const set = (next: unknown): void => {
  value.value = typeof next === 'boolean' ? next : next == null ? '' : String(next);
};
const invalid = computed(() => ({ 'ion-invalid': !!props.error, 'ion-touched': !!props.error }));
const hint = computed(() => props.field.hint || undefined);
const keyboard = computed(() => KEYBOARDS[props.field.kind as keyof typeof KEYBOARDS] ?? ['text', undefined]);

/** The options of a choice, with a stored value that is no longer one of them. */
const options = computed(() => {
  const listed = props.field.options;
  return text.value && !listed.some((option) => option.value === text.value) ? [...listed, { value: text.value, label: text.value }] : listed;
});

type Rows = { rows: Record<string, unknown>[] };
const client = inject(LIVE_CLIENT_KEY, null);
const picked = ref<ComboOption | null>(null);
watch(text, (held) => {
  if (picked.value?.id !== held) picked.value = null;
});
const record = computed<ComboOption | null>(() => {
  if (!text.value) return null;
  return picked.value ?? { id: text.value, label: props.recordLabel ?? text.value };
});
const search: ComboSearch = async (query) => {
  const where = props.field.search;
  if (!client || !where) return [];
  const words = query.trim();
  const call = client.api.call as unknown as (read: string, input: object) => Promise<Rows>;
  const answer = await call(where.read, { ...(words ? { search: words } : {}), limit: SEARCHED });
  return answer.rows.map((row) => ({ id: String(row[where.value]), label: String(row[where.label] ?? '') }));
};
function pick(option: ComboOption | null): void {
  picked.value = option;
  set(option?.id ?? '');
}
</script>

<template>
  <ion-select
    v-if="field.kind === 'choice'"
    :data-testid="testid"
    :name="field.name"
    :value="text"
    :label="field.label"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    :disabled="disabled"
    :error-text="error"
    :helper-text="hint"
    :class="invalid"
    @ion-change="set($event.detail.value)"
  >
    <ion-select-option
      v-for="option in options"
      :key="option.value"
      :value="option.value"
    >
      {{ option.label }}
    </ion-select-option>
  </ion-select>
  <div
    v-else-if="field.kind === 'switch'"
    class="ep-operation-fields__switch"
  >
    <ion-toggle
      :data-testid="testid"
      :name="field.name"
      :checked="checked"
      label-placement="end"
      justify="start"
      :disabled="disabled"
      @ion-change="set($event.detail.checked)"
    >
      {{ field.label }}
    </ion-toggle>
    <p
      v-if="error"
      class="ep-operation-fields__error"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
  <DecimalInput
    v-else-if="field.kind === 'integer' || field.kind === 'number'"
    :testid="testid"
    :name="field.name"
    :whole="field.kind === 'integer'"
    :thousands="field.kind === 'number'"
    :model-value="text"
    :label="field.label"
    :placeholder="field.placeholder || undefined"
    :disabled="disabled"
    :error-text="error"
    :helper-text="hint"
    :show-error="tried"
    @update:model-value="set"
  />
  <MoneyInput
    v-else-if="field.kind === 'money'"
    :testid="testid"
    :name="field.name"
    :model-value="text"
    :label="field.label"
    :money="money"
    :disabled="disabled"
    :error-text="error"
    :helper-text="hint"
    :show-error="tried"
    @update:model-value="set"
  />
  <component
    :is="field.kind === 'date' ? DateField : field.kind === 'time' ? TimeField : DateTimeField"
    v-else-if="field.kind === 'date' || field.kind === 'time' || field.kind === 'datetime'"
    :testid="testid"
    :name="field.name"
    :model-value="text"
    :label="field.label"
    :required="field.required"
    :disabled="disabled"
    :error-text="error"
    @update:model-value="set"
  />
  <Combo
    v-else-if="field.kind === 'reference' && field.search"
    :testid="testid"
    :name="field.name"
    :model-value="record"
    :search="search"
    :label="field.label"
    :placeholder="field.placeholder || undefined"
    :disabled="disabled"
    :error-text="error"
    :helper-text="hint"
    clearable
    @update:model-value="pick"
  />
  <ion-textarea
    v-else-if="field.kind === 'textarea'"
    :data-testid="testid"
    :name="field.name"
    :value="text"
    :label="field.label"
    :placeholder="placeholder"
    label-placement="floating"
    fill="outline"
    mode="md"
    :auto-grow="true"
    :maxlength="field.max_length ?? undefined"
    :disabled="disabled"
    :error-text="error"
    :helper-text="hint"
    :class="['ep-operation-fields__wide', invalid]"
    @ion-input="set($event.detail.value)"
  />
  <ion-input
    v-else
    :data-testid="testid"
    :name="field.name"
    :value="text"
    :type="keyboard[0]"
    :inputmode="keyboard[1]"
    autocomplete="off"
    :label="field.label"
    :placeholder="placeholder"
    label-placement="floating"
    fill="outline"
    mode="md"
    :maxlength="field.max_length ?? undefined"
    :disabled="disabled"
    :error-text="error"
    :helper-text="hint"
    :class="invalid"
    @ion-input="set($event.detail.value)"
  />
</template>

<style scoped>
/* In a grid, a switch sits in the middle of its row's height, beside the fields' boxes. */
.ep-operation-fields__switch {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.ep-operation-fields__error {
  margin: 4px 0 0;
  color: var(--ion-color-danger);
  font-size: 0.75rem;
}
</style>
