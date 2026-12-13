<script setup lang="ts">
// The field a figure that is not money is typed in (a percent, a quantity; with `whole`, a count): a text field with
// the decimal or the number keyboard, because a number field drops the comma a person types in Spanish when the device
// is in English («5,2» becomes 52, «1,5» becomes 15). `v-model` is the text as typed; the form sends it with
// `serverDecimal` (or `serverWhole`) and writes a stored decimal back with `decimalFieldText`. On leaving, a figure
// with decimals is rewritten in the page's decimal mark («7.50» → «7,5»).
import { IonInput } from '@ionic/vue';
import { computed } from 'vue';

import { useComponentLocale } from '../locale';
import { decimalFieldText, readDecimal } from './decimal';

const props = withDefaults(
  defineProps<{
    /** The field's label; without one, the page names the field (`aria-label`) where it says its name. */
    label?: string;
    /** The `data-testid` of the ion-input; without one, the page's `data-testid` falls through to it. */
    testid?: string;
    /** The server's message for the field. */
    errorText?: string;
    helperText?: string;
    disabled?: boolean;
    /** A whole number: the number keyboard, and what is typed stays as it is. */
    whole?: boolean;
  }>(),
  { label: undefined, testid: undefined, errorText: undefined, helperText: undefined, disabled: false, whole: false },
);
const text = defineModel<string>({ required: true });

const locale = useComponentLocale();
const message = computed(() => props.errorText || undefined);

function onInput(value: string | number | null | undefined): void {
  text.value = value === null || value === undefined ? '' : String(value);
}

function onBlur(): void {
  if (props.whole) return;
  const figure = readDecimal(text.value);
  if (figure === null) return;
  const shown = decimalFieldText(figure, locale.value);
  if (shown !== text.value) text.value = shown;
}
</script>

<template>
  <ion-input
    :data-testid="testid"
    :model-value="text"
    type="text"
    :inputmode="whole ? 'numeric' : 'decimal'"
    :label="label"
    label-placement="floating"
    fill="outline"
    mode="md"
    :disabled="disabled"
    :helper-text="helperText"
    :error-text="message"
    :class="{ 'ion-invalid': !!message, 'ion-touched': !!message }"
    @update:model-value="onInput"
    @ion-blur="onBlur"
  />
</template>
