<script setup lang="ts">
// The fields of an operation's form as its server describes them (`useOperationForm`), in the order of its model and
// each with the control of its kind; it goes in `FormModal`'s slot with its `fieldErrors`. The page keeps the values
// (`v-model`, by the name of each field: it starts them with `rules.blank()` and sends `rules.sent(values)`) and the
// submit; a field not in the values yet shows its default. A field the page paints itself goes in the slot
// `field-<name>`; `only` paints some of them, in its order, for a page that lays them out in parts.
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { readFigure } from '../DecimalInput';
import type { Money } from '../format';
import { InlineFeedback } from '../InlineFeedback';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';
import OperationField from './OperationField.vue';
import type { OperationFieldValue, OperationFormField } from './types';
import type { UseOperationForm } from './useOperationForm';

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
    /** The fields painted, in this order; all of the model's without it. */
    only?: readonly string[];
    /** `grid`: side by side as many as fit, a long text across them (the form of a record on its page). */
    layout?: 'stack' | 'grid';
    /** The money of the amounts. */
    money?: Money;
    /** The names of the records the values name, by field, for a record that exists. */
    labels?: Readonly<Record<string, string>>;
  }>(),
  { fieldErrors: () => ({}), disabled: () => [], only: undefined, layout: 'stack', money: undefined, labels: () => ({}) },
);

defineSlots<Record<`field-${string}`, (props: { field: OperationFormField; error: string | undefined }) => unknown>>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const locale = useComponentLocale();

const fields = computed(() => {
  const all = props.form.model.value?.fields ?? [];
  if (!props.only) return all;
  const byName = new Map(all.map((field) => [field.name, field]));
  return props.only.flatMap((name) => byName.get(name) ?? []);
});
const reading = computed(() => !props.form.model.value && props.form.status.value === 'loading');
const failed = computed(() => !props.form.model.value && props.form.status.value === 'error');
const failure = computed(() => {
  const error = props.form.error.value;
  return error !== null && typeof error === 'object' && 'message' in error ? String(error.message) : '';
});

/** The figures that could not be read at the last `readable()`, by field. */
const unread = ref<Record<string, string>>({});
const tried = ref(false);
const FIGURES = new Set(['integer', 'number']);

const errorOf = (name: string): string | undefined => props.fieldErrors[name] || unread.value[name] || undefined;
/** The example of a field; without one, «optional» for a field that can be left empty. */
const placeholderOf = (field: OperationFormField): string | undefined =>
  field.placeholder || (field.required || (field.min_length ?? 0) > 0 ? undefined : t('operationForm.optional'));
const set = (name: string, value: OperationFieldValue | undefined): void => {
  values.value = { ...values.value, [name]: value };
};

/** Whether every figure shown can be sent: one that is no figure is told under its field, and one that reads two ways
 *  («1.250») by the field itself. The page does not save while it is not. */
function readable(): boolean {
  tried.value = true;
  const refused = fields.value
    .filter((field) => FIGURES.has(field.kind))
    .map((field) => ({ field, read: readFigure(String(values.value[field.name] ?? ''), locale.value) }))
    .filter(({ read }) => !read.ok);
  unread.value = Object.fromEntries(
    refused.filter(({ read }) => !read.ok && read.reason === 'not_figure').map(({ field }) => [field.name, t('operationForm.notFigure')]),
  );
  return refused.length === 0;
}

defineExpose({ readable });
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
    :class="['ep-form-fields', { 'ep-operation-fields--grid': layout === 'grid' }]"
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
      <OperationField
        v-else
        :model-value="values[field.name]"
        :field="field"
        :testid="`${testid}-${field.name}`"
        :error="errorOf(field.name)"
        :disabled="disabled.includes(field.name)"
        :placeholder="placeholderOf(field)"
        :money="money"
        :record-label="labels[field.name]"
        :tried="tried"
        @update:model-value="set(field.name, $event)"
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

/* The form of a record on its page: as many fields side by side as fit, a long text across them all. */
.ep-operation-fields--grid {
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 0.75rem;
  container-type: inline-size;
}

.ep-operation-fields--grid > :deep(.ep-operation-fields__wide) {
  grid-column: 1 / -1;
}
</style>
