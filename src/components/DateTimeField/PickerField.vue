<script setup lang="ts">
// The field DateField and TimeField share: read-only and outlined like the other fields of a form (or bare, for a row
// of filters that styles it), it shows the value as the person reads it and opens Ionic's own picker, ion-datetime,
// in a popover in the middle of the screen, with Done, Cancel and, unless the field is required, Clear. Never the
// device's native picker, which paints in its own colours and language.
import { IonDatetime, IonInput, IonPopover } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { tellTheForm } from '../tell-the-form';
import { useComponentLocale } from '../locale';
import { SKIP_SCROLL_ASSIST } from '../scroll-assist';
import en from './locales/en.json';
import es from './locales/es.json';
import { countEveryMonthTap } from './monthTaps';
import { firstDayOfWeek } from './pickerValues';

const props = defineProps<{
  label: string;
  /** The `data-testid` of the ion-input. */
  testid?: string;
  /** The value as the person reads it. */
  text: string;
  /** The icon at the end of the field, `set:name`. */
  icon: string;
  presentation: 'date' | 'time';
  /** The value ion-datetime opens on (ISO); empty for none. */
  value?: string;
  min?: string;
  max?: string;
  /** ion-datetime's `minuteValues`. */
  minuteValues?: string;
  required?: boolean;
  disabled?: boolean;
  errorText?: string;
  helperText?: string;
  /** The field's name in the form, and in a refusal of the server. */
  name?: string;
  /** A control of a row of filters, which styles it: no outline nor painted label (the label is its accessible name). */
  compact?: boolean;
  /** What it reads while empty. */
  placeholder?: string;
}>();

const emit = defineEmits<{ pick: [value: string | null] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const locale = useComponentLocale();
const weekStart = computed(() => firstDayOfWeek(locale.value));

const field = ref<InstanceType<typeof IonInput>>();
const open = ref(false);

const OPENING_KEYS = new Set(['Enter', ' ', 'ArrowDown']);

function show(): void {
  if (!props.disabled) open.value = true;
}

function onKeydown(event: KeyboardEvent): void {
  if (!OPENING_KEYS.has(event.key) || props.disabled) return;
  event.preventDefault();
  show();
}

/** The field opens no keyboard, so Ionic is asked not to move the page for one as it takes the focus: it does so with the
 *  finger still on the field, which it leaves deaf meanwhile, and the tap never becomes the click that opens the picker. */
function onFocusIn(event: FocusEvent): void {
  if (event.target instanceof HTMLInputElement) event.target.setAttribute(SKIP_SCROLL_ASSIST, 'true');
}

/** A tapped day (Ionic's `calendar-day` part) is the answer, with no Done to press after it. */
function onTap(event: MouseEvent): void {
  const [tapped] = event.composedPath();
  if (tapped instanceof Element && tapped.matches('[part~="calendar-day"]')) void (event.currentTarget as HTMLIonDatetimeElement).confirm();
}

/** A tapped day, Done or Clear: the value goes to the page, the form around the field hears a native `input`, as from
 *  a typed field, and the picker closes. */
function onChange(event: CustomEvent<{ value?: string | string[] | null }>): void {
  const value = typeof event.detail.value === 'string' && event.detail.value ? event.detail.value : null;
  emit('pick', value);
  tellTheForm(field.value?.$el);
  open.value = false;
}
</script>

<template>
  <div
    class="ep-picker-field"
    @focusin.capture="onFocusIn"
  >
    <ion-input
      ref="field"
      :data-testid="testid"
      :model-value="text"
      :readonly="true"
      :label="compact ? undefined : label"
      :aria-label="compact ? label : undefined"
      :label-placement="compact ? 'start' : 'floating'"
      :fill="compact ? undefined : 'outline'"
      mode="md"
      :placeholder="placeholder"
      :name="name"
      :required="required"
      :disabled="disabled"
      :helper-text="helperText"
      :error-text="errorText"
      :class="{ 'ion-invalid': !!errorText, 'ion-touched': !!errorText }"
      aria-haspopup="dialog"
      @click="show"
      @keydown="onKeydown"
    >
      <HubIcon
        slot="end"
        class="ep-picker-field__icon"
        :name="icon"
      />
    </ion-input>
    <ion-popover
      :class="['ep-picker-field__popover', `ep-picker-field__popover--${presentation}`]"
      :is-open="open"
      @will-dismiss="open = false"
    >
      <ion-datetime
        :presentation="presentation"
        :value="value || undefined"
        :min="min"
        :max="max"
        :minute-values="minuteValues"
        :prefer-wheel="presentation === 'time'"
        :locale="locale"
        :first-day-of-week="weekStart"
        :show-default-buttons="true"
        :show-clear-button="!required"
        :done-text="t('dateTimeField.done')"
        :cancel-text="t('dateTimeField.cancel')"
        :clear-text="t('dateTimeField.clear')"
        @click.capture="countEveryMonthTap"
        @click="onTap"
        @ion-change="onChange"
      />
    </ion-popover>
  </div>
</template>

<style scoped>
.ep-picker-field ion-input {
  cursor: pointer;
}
.ep-picker-field__icon {
  color: var(--ep-text-muted);
  pointer-events: none;
}
/* ion-datetime draws its month up to 350 px wide and 296 px at least (seven days of 40 px). Nearer than 30 px to a side of
   the screen, Ionic pushes the popover to that side. */
.ep-picker-field__popover--date {
  --width: clamp(296px, calc(100vw - 64px), 350px);
}
.ep-picker-field__popover--time {
  --width: 16rem;
}
</style>
