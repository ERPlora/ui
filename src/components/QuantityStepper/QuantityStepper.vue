<script setup lang="ts">
// How many of something: one less, the figure and one more (a line of a check, a dish of an order, an option picked
// twice). It only says what was asked (`change`, as the server reads a quantity: «2», «0.532»); the figure shows what
// the page keeps, so a refused quantity puts the field back by itself. Whole units unless `decimals`, where a weight
// or a time is typed in the reader's language («0,532») and shows its unit. The field shows the figure ungrouped
// («1500»), and what is typed is read as `DecimalInput` reads it: a whole figure with its thousands («1.000» in Spanish
// is a thousand), and one with decimals that reads two ways («1.250») stays as typed and says both readings under it,
// asking nothing until it is settled; while it holds one, it tells the page (`unsettled`), so that what goes on from
// the figure waits. A figure the page refused with words (`errorText`) stays as typed with the words under it, and a
// figure typed then is asked even if it is the one the page keeps. One less and one more wait at `min` and `max`. A
// page that turns the stepper off while it saves the figure just asked still gets every tap: one less and one more
// keep counting from that figure, and what they count meanwhile is asked once the page has saved, so two quick taps
// on «+» ask for two more.
import { IonButton } from '@ionic/vue';
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { readFigure, serverWhole, twoWaysText } from '../DecimalInput/figure';
import { comeIntoView } from '../FormModal/markInView';
import { decimalMark } from '../format';
import { useComponentLocale } from '../locale';
import { tellTheForm } from '../tell-the-form';
import en from './locales/en.json';
import es from './locales/es.json';

const props = withDefaults(
  defineProps<{
    quantity: number | string;
    /** The unit the figure counts; none, or «ud», is not shown. */
    unit?: string;
    min?: number;
    max?: number;
    /** A figure with decimals may be typed (a weight); else whole units. */
    decimals?: boolean;
    disabled?: boolean;
    /** What the field counts, for a screen reader; «Quantity» by default. */
    label?: string;
    decreaseLabel?: string;
    increaseLabel?: string;
    /** The page's words for the figure it was last asked and refused; the field keeps that figure as typed. */
    errorText?: string;
    /** Prefix of the `data-testid` hooks (`-minus`, `-field`, `-unit`, `-plus`, `-doubt`, `-error`). */
    testid?: string;
  }>(),
  {
    unit: '',
    min: 0,
    max: undefined,
    label: undefined,
    decreaseLabel: undefined,
    increaseLabel: undefined,
    errorText: '',
    testid: 'quantity-stepper',
  },
);
const emit = defineEmits<{ change: [quantity: string]; unsettled: [unsettled: boolean] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const locale = useComponentLocale();
const field = useTemplateRef<HTMLInputElement>('field');
const box = useTemplateRef<HTMLElement>('box');
const doubtId = `ep-quantity-doubt-${useId()}`;
/** Both readings of the figure with decimals last typed, which reads two ways; `''` when there is no doubt. */
const doubt = shallowRef('');
/** What the field held when the doubt was said. Typed again as it was, no `change` follows: the doubt comes back. */
let doubted = '';
// Told as it happens, not on the next render: the tap that leaves the field may be on what goes on from it.
watch(
  () => doubt.value !== '',
  (unsettled) => emit('unsettled', unsettled),
  { flush: 'sync' },
);
onBeforeUnmount(() => {
  doubt.value = '';
});
/** What is said under the stepper. */
const problem = computed(() => doubt.value || props.errorText);
// Said, it comes into view with the figure it speaks of: in a low box (a check on a phone) it fell under its foot.
watch(
  () => problem.value !== '',
  (said) => {
    if (said) void nextTick(() => box.value && comeIntoView(box.value));
  },
);

const value = computed(() => Number(props.quantity));
/** The locale's decimal separator, as typed («,» in Spanish). */
const separator = computed(() => decimalMark(locale.value));
/** The figure as typed: without trailing zeros, the locale's mark, ungrouped. */
const shown = computed(() => String(value.value).replace('.', separator.value));
/** What the field holds: the figure shown, or what the person is typing. */
const text = shallowRef(shown.value);
/** The figure last asked, as the field held it: what it shows again if the page refuses it with words. */
let askedText = shown.value;
/** The figure last asked while the page saves it, and the one − and + have counted to since. */
const asked = shallowRef<number | null>(null);
const counted = shallowRef<number | null>(null);
const saving = computed(() => props.disabled && asked.value !== null);
const off = computed(() => props.disabled && !saving.value);
/** What − and + count from. */
const base = computed(() => (saving.value ? (counted.value ?? asked.value ?? value.value) : value.value));
const lessDisabled = computed(() => off.value || base.value <= props.min);
const moreDisabled = computed(() => off.value || (props.max !== undefined && base.value >= props.max));

function reset(): void {
  doubt.value = '';
  doubted = '';
  text.value = props.errorText ? askedText : shown.value;
  if (field.value) field.value.value = text.value;
}
watch([shown, () => props.errorText], reset);
// Turned off and on while the page saves, the field shows what it keeps; one that reads two ways waits for the person.
watch(
  () => props.disabled,
  () => {
    if (!doubt.value) reset();
  },
);

function within(next: number): boolean {
  return next >= props.min && (props.max === undefined || next <= props.max);
}

function ask(next: number): void {
  asked.value = next;
  askedText = String(next).replace('.', separator.value);
  emit('change', String(next));
  // A page that does not turn the stepper off as it takes the figure is done with it.
  void nextTick(() => {
    if (!props.disabled) asked.value = null;
  });
}

/** One less or one more, no further than the floor and the ceiling: one less of half a kilo asks none. */
function step(by: number): void {
  reset();
  const next = Math.round(Math.min(props.max ?? Infinity, Math.max(props.min, base.value + by)) * 1000) / 1000;
  if (next === base.value) return;
  if (saving.value) counted.value = next;
  else ask(next);
  tellTheForm(field.value);
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) return;
    const next = counted.value;
    asked.value = null;
    counted.value = null;
    if (next !== null && next !== value.value) ask(next);
  },
);

/** The figure typed, as the server reads it; `null` for none. Any decimals with `decimals`: the step of the unit is
 *  the server's to judge. */
function typedFigure(typed: string): string | null {
  if (!props.decimals) {
    const whole = serverWhole(typed, locale.value);
    return typeof whole === 'number' ? String(whole) : null;
  }
  const read = readFigure(typed, locale.value);
  return read.ok ? read.value : null;
}

function onInput(event: Event): void {
  text.value = (event.target as HTMLInputElement).value;
  doubt.value = doubted && text.value === doubted ? twoWaysText(doubted, locale.value) : '';
}

function onChange(): void {
  // The field itself is read: what fills it without typing may say only `change`.
  const typed = field.value?.value ?? text.value;
  text.value = typed;
  const figure = typedFigure(typed);
  if (figure !== null && (Number(figure) !== value.value || props.errorText) && within(Number(figure))) {
    doubt.value = '';
    doubted = '';
    askedText = typed;
    emit('change', figure);
    return;
  }
  const twoWays = props.decimals ? twoWaysText(typed, locale.value) : '';
  if (!twoWays) return reset();
  doubted = typed;
  doubt.value = twoWays;
}
</script>

<template>
  <span
    ref="box"
    class="ep-quantity-field"
    @click.stop
  >
    <span class="ep-quantity">
      <ion-button
        fill="clear"
        class="ep-quantity__btn"
        :data-testid="`${testid}-minus`"
        :aria-label="decreaseLabel ?? t('quantityStepper.less')"
        :title="decreaseLabel ?? t('quantityStepper.less')"
        :disabled="lessDisabled"
        @click="step(-1)"
      >
        <span aria-hidden="true">−</span>
      </ion-button>
      <input
        ref="field"
        class="ep-quantity__field"
        type="text"
        :inputmode="decimals ? 'decimal' : 'numeric'"
        :value="text"
        :aria-label="label ?? t('quantityStepper.quantity')"
        :aria-invalid="problem ? 'true' : undefined"
        :aria-describedby="problem ? doubtId : undefined"
        :disabled="disabled"
        :data-testid="`${testid}-field`"
        @input="onInput"
        @change="onChange"
        @keydown.enter="($event.target as HTMLInputElement).blur()"
      >
      <span
        v-if="unit && unit !== 'ud'"
        class="ep-quantity__unit"
        :data-testid="`${testid}-unit`"
      >{{ unit }}</span>
      <ion-button
        fill="clear"
        class="ep-quantity__btn"
        :data-testid="`${testid}-plus`"
        :aria-label="increaseLabel ?? t('quantityStepper.more')"
        :title="increaseLabel ?? t('quantityStepper.more')"
        :disabled="moreDisabled"
        @click="step(1)"
      >
        <span aria-hidden="true">+</span>
      </ion-button>
    </span>
    <span
      v-if="problem"
      :id="doubtId"
      class="ep-quantity__doubt"
      role="alert"
      :data-testid="doubt ? `${testid}-doubt` : `${testid}-error`"
    >{{ problem }}</span>
  </span>
</template>

<style scoped>
.ep-quantity-field {
  display: inline-flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 0.25rem;
}
.ep-quantity {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  background: var(--ion-card-background);
  border: 1px solid var(--ep-border);
  border-radius: 10px;
}
/* A touch target of 44 px: Ionic's iOS button is at least 3.1em high otherwise, which beats a `height`. */
.ep-quantity__btn {
  width: 2.75rem;
  height: 2.75rem;
  min-height: 2.75rem;
  margin: 0;
  font-size: 1.35rem;
  font-weight: 700;
  --color: var(--ion-text-color);
  --padding-start: 0;
  --padding-end: 0;
}
.ep-quantity__btn:disabled,
.ep-quantity__btn[disabled] {
  opacity: 0.4;
}
/* As wide as the figure it holds, so a weight reads whole («0,532»). */
.ep-quantity__field {
  field-sizing: content;
  min-width: 2.3rem;
  height: 2.75rem;
  padding: 0 0.35rem;
  font: inherit;
  font-weight: 700;
  text-align: center;
  color: inherit;
  background: transparent;
  border: none;
  border-inline: 1px solid var(--ep-border);
}
/* Without field-sizing (before Chrome 123, Safari 26.2 and Firefox 152) a text field is twenty characters wide. */
@supports not (field-sizing: content) {
  .ep-quantity__field {
    width: 2.3rem;
  }
}
.ep-quantity__unit {
  padding: 0 0.25rem;
  font-size: 0.72rem;
  color: var(--ion-color-medium);
}
.ep-quantity__field[aria-invalid='true'] {
  color: var(--ion-color-danger);
}
/* As wide as the stepper above it, so saying a doubt never moves the stepper nor widens what holds it. */
.ep-quantity__doubt {
  inline-size: 0;
  min-inline-size: 100%;
  font-size: 0.75rem;
  line-height: 1.3;
  color: var(--ion-color-danger);
}
</style>
