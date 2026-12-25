<script setup lang="ts">
// The field a figure that is not money is typed in (a percent, a quantity; with `whole`, a count): a text field with
// the decimal or the number keyboard, because a number field drops the comma a person types in Spanish when the device
// is in English («5,2» becomes 52, «1,5» becomes 15). `v-model` is the text as typed; the form sends it with
// `serverDecimal` (or `serverWhole`) and writes a stored decimal back with `decimalFieldText`. On leaving, a figure
// with decimals is rewritten in the page's decimal mark («7.50» → «7,5»). With `thousands`, a figure that can be large:
// its thousands are read too, the form reads it with `readFigure`, and one that reads two ways («1.250») says so. A
// `signed` figure (a coordinate) has a ± button, because a phone's decimal and number keyboards have no minus.
import { IonInput } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { useComponentLocale } from '../locale';
import SignToggle from '../SignToggle/SignToggle.vue';
import { decimalFieldText, readDecimal } from './decimal';
import { readFigure } from './figure';
import en from './locales/en.json';
import es from './locales/es.json';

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
    /** A figure that can be large (a surface, a stock): it can be typed with its thousands. */
    thousands?: boolean;
    /** A save was tried: a figure that reads two ways says so without leaving the field. */
    showError?: boolean;
    /** A figure that can be negative (a coordinate): a ± button changes its sign (`<testid>-sign`). */
    signed?: boolean;
  }>(),
  {
    label: undefined,
    testid: undefined,
    errorText: undefined,
    helperText: undefined,
    disabled: false,
    whole: false,
    thousands: false,
    showError: false,
    signed: false,
  },
);
const text = defineModel<string>({ required: true });

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const locale = useComponentLocale();
/** The person left the field once: its reading may be said. */
const left = ref(false);

/** Both readings of a figure that reads two ways, each written as the field reads it back; `''` for any other. */
const twoWays = computed(() => {
  if (!props.thousands) return '';
  const read = readFigure(text.value, locale.value);
  if (read.ok || read.reason !== 'two_ways') return '';
  const [grouped, decimal] = [read.grouped, read.decimal].map((reading) => decimalFieldText(reading, locale.value));
  return t('decimalInput.twoWays', { typed: text.value.trim(), grouped, decimal });
});
const message = computed(() => props.errorText || ((left.value || props.showError) && twoWays.value) || undefined);

function onInput(value: string | number | null | undefined): void {
  text.value = value === null || value === undefined ? '' : String(value);
}

function figureTyped(): string | null {
  if (!props.thousands) return readDecimal(text.value);
  const read = readFigure(text.value, locale.value);
  return read.ok ? read.value : null;
}

function onBlur(): void {
  left.value = true;
  if (props.whole) return;
  const figure = figureTyped();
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
  >
    <SignToggle
      v-if="signed"
      v-model="text"
      :label="t('decimalInput.sign')"
      :testid="testid && `${testid}-sign`"
      :disabled="disabled"
    />
  </ion-input>
</template>
