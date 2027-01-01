<script setup lang="ts">
// The fields of an operation's form as its server describes them (`useOperationForm`), in the order of its model and
// each with the control of its kind; it goes in `FormModal`'s slot with its `fieldErrors`. The page keeps the values
// (`v-model`, by the name of each field) and the submit: a field nothing was chosen in shows its default and stays out
// of the values, so the server applies that default. A field the page paints itself goes in the slot `field-<name>`.
import { IonButton, IonInput, IonSelect, IonSelectOption, IonSpinner, IonToggle } from '@ionic/vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { DateField, DateTimeField, TimeField } from '../DateTimeField';
import { DecimalInput } from '../DecimalInput';
import { InlineFeedback } from '../InlineFeedback';
import en from './locales/en.json';
import es from './locales/es.json';
import type { OperationFormField } from './types';
import type { UseOperationForm } from './useOperationForm';

export type OperationFieldValue = string | boolean;

const values = defineModel<Readonly<Record<string, OperationFieldValue | undefined>>>({ default: () => ({}) });
const props = withDefaults(
  defineProps<{
    form: UseOperationForm;
    /** Prefix of each control's `data-testid` (`<testid>-<name>`) and of its states (`-loading`, `-error`, `-empty`). */
    testid: string;
    /** The messages of the last refusal, by field (`FormModal`'s `fieldErrors`). */
    fieldErrors?: Readonly<Record<string, string>>;
    /** The fields shown that cannot change (the key of a record that exists). */
    disabled?: readonly string[];
  }>(),
  { fieldErrors: () => ({}), disabled: () => [] },
);

defineSlots<Record<`field-${string}`, (props: { field: OperationFormField; error: string | undefined }) => unknown>>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });

const fields = computed(() => props.form.model.value?.fields ?? []);
const reading = computed(() => !props.form.model.value && props.form.status.value === 'loading');
const failed = computed(() => !props.form.model.value && props.form.status.value === 'error');
const failure = computed(() => {
  const error = props.form.error.value;
  return error !== null && typeof error === 'object' && 'message' in error ? String(error.message) : '';
});

const text = (field: OperationFormField): string => {
  const value = values.value[field.name] ?? field.default;
  return value === null || value === undefined ? '' : String(value);
};
const checked = (field: OperationFormField): boolean => (values.value[field.name] ?? field.default) === true;
const set = (name: string, value: unknown): void => {
  values.value = { ...values.value, [name]: typeof value === 'boolean' ? value : value == null ? '' : String(value) };
};
const id = (name: string): string => `${props.testid}-${name}`;
const errorOf = (name: string): string | undefined => props.fieldErrors[name] || undefined;
const invalid = (name: string) => ({ 'ion-invalid': !!errorOf(name), 'ion-touched': !!errorOf(name) });
const off = (name: string): boolean => props.disabled.includes(name);
const placeholderOf = (field: OperationFormField): string | undefined =>
  field.placeholder || (field.required ? undefined : t('operationForm.optional'));
</script>

<template>
  <p
    v-if="reading"
    class="ep-operation-fields__state"
    :data-testid="`${testid}-loading`"
  >
    <ion-spinner
      name="crescent"
      aria-hidden="true"
    />
    {{ t('operationForm.loading') }}
  </p>
  <InlineFeedback
    v-else-if="failed"
    tone="danger"
    :heading="t('operationForm.loadError')"
    :data-testid="`${testid}-error`"
  >
    {{ failure }}
    <template #actions>
      <ion-button
        size="small"
        :data-testid="`${testid}-retry`"
        @click="form.retry()"
      >
        {{ t('operationForm.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <p
    v-else-if="form.model.value && !fields.length"
    class="ep-operation-fields__state"
    :data-testid="`${testid}-empty`"
  >
    {{ t('operationForm.empty') }}
  </p>
  <div
    v-else
    class="ep-form-fields"
  >
    <template
      v-for="field in fields"
      :key="field.name"
    >
      <slot
        v-if="$slots[`field-${field.name}`]"
        :name="`field-${field.name}`"
        :field="field"
        :error="errorOf(field.name)"
      />
      <ion-select
        v-else-if="field.kind === 'choice'"
        :data-testid="id(field.name)"
        :name="field.name"
        :value="text(field)"
        :label="field.label"
        label-placement="floating"
        fill="outline"
        mode="md"
        interface="popover"
        :disabled="off(field.name)"
        :error-text="errorOf(field.name)"
        :class="invalid(field.name)"
        @ion-change="set(field.name, $event.detail.value)"
      >
        <ion-select-option
          v-for="option in field.options"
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
          :data-testid="id(field.name)"
          :name="field.name"
          :checked="checked(field)"
          label-placement="end"
          justify="start"
          :disabled="off(field.name)"
          @ion-change="set(field.name, $event.detail.checked)"
        >
          {{ field.label }}
        </ion-toggle>
        <p
          v-if="errorOf(field.name)"
          class="ep-operation-fields__error"
          role="alert"
        >
          {{ errorOf(field.name) }}
        </p>
      </div>
      <DecimalInput
        v-else-if="field.kind === 'integer' || field.kind === 'number'"
        :testid="id(field.name)"
        :name="field.name"
        :whole="field.kind === 'integer'"
        :model-value="text(field)"
        :label="field.label"
        :placeholder="field.placeholder || undefined"
        :disabled="off(field.name)"
        :error-text="errorOf(field.name)"
        @update:model-value="set(field.name, $event)"
      />
      <DateField
        v-else-if="field.kind === 'date'"
        :testid="id(field.name)"
        :name="field.name"
        :model-value="text(field)"
        :label="field.label"
        :required="field.required"
        :disabled="off(field.name)"
        :error-text="errorOf(field.name)"
        @update:model-value="set(field.name, $event)"
      />
      <TimeField
        v-else-if="field.kind === 'time'"
        :testid="id(field.name)"
        :name="field.name"
        :model-value="text(field)"
        :label="field.label"
        :required="field.required"
        :disabled="off(field.name)"
        :error-text="errorOf(field.name)"
        @update:model-value="set(field.name, $event)"
      />
      <DateTimeField
        v-else-if="field.kind === 'datetime'"
        :testid="id(field.name)"
        :name="field.name"
        :model-value="text(field)"
        :label="field.label"
        :required="field.required"
        :disabled="off(field.name)"
        :error-text="errorOf(field.name)"
        @update:model-value="set(field.name, $event)"
      />
      <ion-input
        v-else
        :data-testid="id(field.name)"
        :name="field.name"
        :value="text(field)"
        :label="field.label"
        :placeholder="placeholderOf(field)"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="field.max_length ?? undefined"
        :disabled="off(field.name)"
        :error-text="errorOf(field.name)"
        :class="invalid(field.name)"
        @ion-input="set(field.name, $event.detail.value)"
      />
    </template>
  </div>
</template>

<style scoped>
.ep-operation-fields__state {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--ion-color-medium-shade, #5f5f5f);
}

.ep-operation-fields__switch {
  display: flex;
  flex-direction: column;
}

.ep-operation-fields__error {
  margin: 4px 0 0;
  color: var(--ion-color-danger);
  font-size: 0.75rem;
}
</style>
