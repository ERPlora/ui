<script setup lang="ts">
// A short form in a dialog, its fields in the default slot; longer entity forms go in a page. `submit` never closes it:
// the page sets `open = false` once its command succeeds, and meanwhile passes `pending` and, on failure, the command's
// `error` (its message on top, its 422 `fields` to the slot as `fieldErrors`). Cancel, the close button, Escape, the
// backdrop and the system Back emit `cancel` once `canDismiss` agrees; closing from the page is no cancel and never asks.
import { IonButton, IonButtons, IonHeader, IonModal, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue';
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { CopyLinkButton } from '../CopyLinkButton';
import { focusedElement } from '../focus';
import { InlineFeedback } from '../InlineFeedback';
import { useDismissal } from './dismissal';
import { hasItsOwnControl, isSaid, PAINTS_ITS_MESSAGE, repeatsAFieldReason, saidUnderAField } from './formFields';
import { focusFirstField } from './formFocus';
import { useFormRefusal } from './formRefusal';
import en from './locales/en.json';
import es from './locales/es.json';
import { comeIntoView, firstMarkIn } from './markInView';
import { useMissingFields } from './missingFields';
import { titleParts } from './titleParts';
import type {
  FormModalError,
  FormModalFieldsSlotProps,
  FormModalFooterSlotProps,
  FormModalPhoneLayout,
  FormModalRole,
  FormModalSize,
  MissingFields,
} from './types';

const props = withDefaults(
  defineProps<{
    /** Title of the dialog, and its accessible name. */
    title: string;
    /** Text of the submit button (default «Save»). */
    submitLabel?: string;
    /** Text of the cancel button (default «Cancel»). */
    cancelLabel?: string;
    /** A submit is running: Save shows a spinner and nothing submits or closes the dialog. */
    pending?: boolean;
    /** The command's error: its message on top until anything changes, its `fields` to the slot. What the window cannot
     *  do whatever is typed (a read that failed) is no refusal: it goes in the slot. */
    error?: FormModalError | null;
    /** `md` 480px, `sm` 420px, `lg` 640px, `xl` 920px (desktop and tablet). */
    size?: FormModalSize;
    /** A tap on the backdrop cancels (never while pending). */
    dismissOnBackdrop?: boolean;
    /** The fields still missing. Save stays on: pressed, it marks them in the slot's `fieldErrors` and sends nothing. */
    missing?: MissingFields;
    /** Save is disabled, whatever is typed. A field still missing goes in `missing`. */
    submitDisabled?: boolean;
    /** What is still missing while Save is disabled, said next to the buttons. */
    submitHint?: string;
    /** Ionic colour of Save (`danger` for a destructive form). */
    submitColor?: string;
    /** Icon of Save (`set:name`, registered in `shell/icons.ts`). */
    submitIcon?: string;
    /** `alertdialog` for consequential confirmations. */
    role?: FormModalRole;
    /** Below 640px: a bottom `sheet` (forms), the centred `card` (confirmations) or `fullscreen` (long forms). */
    phoneLayout?: FormModalPhoneLayout;
    /** It only shows data: the footer is a single «Close» (no Save, no Cancel) and nothing submits. */
    readonly?: boolean;
    /** Prefix of the `data-testid` hooks (`<testid>`, `-submit`, `-cancel`, `-close`, `-copy-link`, `-done`, `-error`). */
    testid?: string;
    /** Asked before the person closes it (Cancel, close, Escape, backdrop, Back): `false` keeps it open. */
    canDismiss?: () => boolean | Promise<boolean>;
    /** A record open in its window over the list, at its own address: «Copy link» beside the close button. */
    copyLink?: boolean;
    /** The names of the fields the server judges together (a range, a product and its quantity): what it says under one goes when another changes. */
    ranges?: readonly (readonly string[])[];
  }>(),
  {
    submitLabel: undefined,
    cancelLabel: undefined,
    pending: false,
    error: null,
    size: 'md',
    dismissOnBackdrop: true,
    missing: () => ({}),
    submitDisabled: false,
    submitHint: '',
    submitColor: 'primary',
    submitIcon: undefined,
    role: 'dialog',
    phoneLayout: 'sheet',
    readonly: false,
    testid: undefined,
    canDismiss: undefined,
    copyLink: false,
    ranges: () => [],
  },
);

const open = defineModel<boolean>('open', { default: false });

const emit = defineEmits<{ submit: []; cancel: [] }>();

defineSlots<{
  default?: (props: FormModalFieldsSlotProps) => unknown;
  footer?: (props: FormModalFooterSlotProps) => unknown;
  summary?: () => unknown;
}>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });

const titleId = `ep-form-modal-title-${useId()}`;
const showsHint = computed(() => props.submitDisabled && !props.readonly && !!props.submitHint.trim());
const form = useTemplateRef<HTMLFormElement>('form');
const body = useTemplateRef<HTMLElement>('body');

const submitText = computed(() => props.submitLabel ?? t('formModal.submit'));
const cancelText = computed(() => props.cancelLabel ?? t('formModal.cancel'));
const backdropDismiss = computed(() => props.dismissOnBackdrop && !props.pending);
/** What the refusal still says while the person corrects it (`useFormRefusal`, shared with the pages' own forms). A
 *  new refusal reads again what the form says and brings it into view. */
const missing = useMissingFields(() => props.missing, () => props.error, () => t('formModal.fillIn'));
const refusal = useFormRefusal(form, missing.refusal, { onRefusal: heardTheRefusal, inView: null, ranges: () => props.ranges });
function heardTheRefusal(refused: boolean): void {
  messageSaid.value = repeatsAFieldReason(missing.refusal.value);
  void nextTick(readWhatTheFormSays);
  if (refused) void nextTick(bringRefusalIntoView);
}
const { refusedFields } = refusal;
const fieldErrors = computed(() => missing.stillMissing(refusal.fieldErrors.value));
/** The message is the reason a field says under itself: the banner leaves it there. Until the form is read, its
 *  fields are taken to say it, so the banner never shows up only to go. */
const messageSaid = shallowRef(false);
/** The refused fields nothing in the form said when the refusal painted: their reasons go on top, since a window
 *  with no marks cannot point at them. */
const unsaid = shallowRef<ReadonlySet<string>>(new Set());
/** Those of them no control of the form is: nothing tells which change corrects them, so any does. */
const nobodys = shallowRef<ReadonlySet<string>>(new Set());
/** Their reasons, once each, but those of the fields the person has changed since. */
const unsaidReasons = computed<readonly string[]>(() => [
  ...new Set(
    Object.entries(fieldErrors.value)
      .filter(([name]) => unsaid.value.has(name) && (refusal.showsError.value || !nobodys.value.has(name)))
      .map(([, reason]) => reason),
  ),
]);
/** The answer of a new try: every message is said again. A new or another refusal says so by itself; the same one
 *  answered again, by `pending` going back once Save was pressed, or by the page judging it again (`judgedAgain`). A press
 *  the page stops before sending, with the refusal as it was, is no answer: nobody judged again what was corrected.
 *  Opening the dialog again is none either: a page that keeps what was typed while it is closed (an order sheet closed to
 *  add a dish) keeps what was corrected too, and one that starts afresh clears its command's error. */
let tried = false;
watch(
  () => props.pending,
  (sending) => {
    if (sending || !tried) return;
    tried = false;
    refusal.sayItAllAgain();
    void nextTick(readWhatTheFormSays);
  },
);
/** The server's words for a refusal by fields: they say nothing but «look at the marks». */
const POINTS_AT_THE_MARKS = 'invalid_payload';
const marksNothing = computed(() => {
  const names = Object.keys(refusedFields.value);
  return names.length > 0 && names.every((name) => unsaid.value.has(name));
});
const showsNotice = computed(
  () => refusal.showsError.value && !missing.stopped.value && !messageSaid.value && !(props.error?.code === POINTS_AT_THE_MARKS && marksNothing.value),
);
const showsBanner = computed(() => showsNotice.value || unsaidReasons.value.length > 0);

const hookPrefix = computed(() => props.testid?.trim() || undefined);
const tid = (part?: string): string | undefined =>
  hookPrefix.value ? [hookPrefix.value, part].filter(Boolean).join('-') : undefined;

/** Bumped on every opening for a fresh `ion-modal`: Ionic copies `aria-label` and `role` into the `role="dialog"` of its
 *  shadow DOM (where `aria-labelledby` cannot reach) only once, when the element loads. */
const presentation = shallowRef(0);
/** What had the focus when the dialog opened: it gets it back on closing. */
let returnFocusTo: HTMLElement | null = null;

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    tried = false;
    missing.forget();
    returnFocusTo = focusedElement();
    presentation.value += 1;
  },
  { flush: 'sync', immediate: true },
);

/** Only Save, Enter and the footer slot's `submit` call this: the `<form>`'s own submit event is just prevented, so a
 *  native button in a custom footer (type submit by default) never submits twice, nor by mistake. */
function submit(): void {
  if (props.pending || props.submitDisabled || props.readonly) return;
  if (missing.stops()) return sayAgain();
  tried = true;
  const before = props.error;
  emit('submit');
  void nextTick(() => answeredWithoutSending(before));
}

/** A press the page answers by itself, sending nothing. A new refusal, though in the same words as the last one (a
 *  clock-out put back before the clock-in once corrected), judged again: every message is said again. Without one, what
 *  the page marks is why nothing happened (a price it cannot read, the person down at Save): it comes into view. The
 *  same refusal handed again while the page sends judges nothing. */
function answeredWithoutSending(before: FormModalError | null | undefined): void {
  if (props.pending) return;
  const now = props.error;
  if (!now || now === before) return bringRefusalIntoView();
  sayAgain();
}
function sayAgain(): void {
  refusal.sayItAllAgain();
  heardTheRefusal(true);
}

const { ionCanDismiss, cancel, onEscape } = useDismissal({
  canDismiss: () => props.canDismiss,
  pending: () => props.pending,
  backdropDismiss: () => backdropDismiss.value,
  open,
  cancelled: () => emit('cancel'),
});

/** The person may have scrolled past what a refusal or the page's own check says (a long form on a phone, Save at its
 *  bottom), and then it looks as if nothing happened: the first marked field or reason the page writes itself, else the
 *  banner, comes into view. */
function bringRefusalIntoView(): void {
  const root = body.value;
  const first = root && (firstMarkIn(root, Object.values(fieldErrors.value), PAINTS_ITS_MESSAGE) ?? root.querySelector('.ep-form-modal__error'));
  if (first) void comeIntoView(first);
}

/** Runs once the refusal has painted, so it reads what the person sees. A closed dialog reads nothing:
 *  its opening reads again (`didPresent`). */
function readWhatTheFormSays(): void {
  const root = body.value;
  const message = missing.refusal.value?.message;
  unsaid.value = new Set(
    root
      ? Object.entries(refusedFields.value)
          .filter(([, reason]) => reason !== message && !isSaid(root, reason))
          .map(([name]) => name)
      : [],
  );
  nobodys.value = new Set(root ? [...unsaid.value].filter((name) => !hasItsOwnControl(root, name)) : []);
  messageSaid.value = root ? saidUnderAField(root, missing.refusal.value) : repeatsAFieldReason(missing.refusal.value);
}

/** Enter in a single-line field submits; a textarea, a button or an IME composition keep theirs, and
 *  so does a field that handles its own Enter: already handled (a Combo picking an option), read
 *  only (a chooser that opens on it), or inside a popover or a modal of a field (its search box).
 *  Scoped ion-input/ion-searchbar let that keydown bubble up to the form. */
const NOT_SUBMITTING_INPUTS = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit']);
function onEnter(event: KeyboardEvent): void {
  if (event.isComposing || event.defaultPrevented) return;
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || NOT_SUBMITTING_INPUTS.has(target.type) || target.readOnly) return;
  const overlay = target.closest('ion-popover, ion-modal');
  if (overlay && form.value?.contains(overlay)) return;
  event.preventDefault();
  submit();
}

/** The dialog closed: Ionic's own dismissal (backdrop, Escape) is a cancel; then the focus goes back. */
function onDidDismiss(): void {
  if (open.value) {
    emit('cancel');
    open.value = false;
  }
  const target = returnFocusTo;
  returnFocusTo = null;
  if (target?.isConnected) target.focus();
}

function onDidPresent(): void {
  readWhatTheFormSays();
  focusFirstField(form.value);
}
</script>

<template>
  <ion-modal
    :key="presentation"
    class="ep-form-modal"
    :is-open="open"
    :backdrop-dismiss="backdropDismiss"
    :can-dismiss="ionCanDismiss"
    :role="role"
    :aria-label="title"
    :aria-labelledby="titleId"
    :data-size="size"
    :data-phone-layout="phoneLayout"
    :data-testid="tid()"
    @did-present="onDidPresent"
    @did-dismiss="onDidDismiss"
  >
    <div
      class="ep-form-modal__content"
      @keydown.esc="onEscape"
    >
      <ion-header class="ion-no-border">
        <ion-toolbar>
          <ion-title
            :id="titleId"
            class="ep-form-modal__title"
          >
            <span>
              <template
                v-for="(part, at) in titleParts(title)"
                :key="at"
              >
                <span
                  v-if="part.whole"
                  class="ep-form-modal__whole"
                >{{ part.text }}</span>
                <template v-else>{{ part.text }}</template>
              </template>
            </span>
          </ion-title>
          <ion-buttons slot="end">
            <CopyLinkButton
              v-if="copyLink"
              :data-testid="tid('copy-link')"
            />
            <ion-button
              class="ep-form-modal__close"
              :aria-label="t('formModal.close')"
              :title="t('formModal.close')"
              :disabled="pending"
              :data-testid="tid('close')"
              @click="cancel"
            >
              <HubIcon
                slot="icon-only"
                name="ion:close-outline"
              />
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>
      <form
        ref="form"
        class="ep-form-modal__form"
        novalidate
        :aria-busy="pending ? 'true' : undefined"
        @submit.prevent
        @keydown.enter="onEnter"
      >
        <div
          ref="body"
          class="ep-form-modal__body ion-padding"
        >
          <InlineFeedback
            v-if="showsBanner"
            class="ep-form-modal__error"
            tone="danger"
            :data-testid="tid('error')"
          >
            <template v-if="showsNotice">
              {{ error?.message }}
            </template>
            <span
              v-for="reason in unsaidReasons"
              :key="reason"
              class="ep-form-modal__reason"
            >{{ reason }}</span>
          </InlineFeedback>
          <slot
            :field-errors="fieldErrors"
            :pending="pending"
          />
        </div>
        <div
          class="ep-form-modal__footer ion-padding-horizontal ion-padding-bottom"
          :class="{ 'ep-form-modal__footer--summary': $slots.summary }"
        >
          <p
            v-if="showsHint"
            class="ep-form-modal__hint"
            role="status"
            :data-testid="tid('hint')"
          >
            {{ submitHint }}
          </p>
          <div
            v-if="$slots.summary"
            class="ep-form-modal__summary"
            :data-testid="tid('summary')"
          >
            <slot name="summary" />
          </div>
          <slot
            name="footer"
            :submit="submit"
            :cancel="cancel"
            :pending="pending"
          >
            <ion-button
              v-if="readonly"
              class="ep-form-modal__done"
              :disabled="pending"
              :data-testid="tid('done')"
              @click="cancel"
            >
              {{ t('formModal.close') }}
            </ion-button>
            <template v-else>
              <ion-button
                class="ep-form-modal__cancel"
                fill="clear"
                :disabled="pending"
                :data-testid="tid('cancel')"
                @click="cancel"
              >
                {{ cancelText }}
              </ion-button>
              <ion-button
                class="ep-form-modal__submit"
                :color="submitColor"
                :disabled="pending || submitDisabled"
                :data-testid="tid('submit')"
                @click="submit"
              >
                <ion-spinner
                  v-if="pending"
                  slot="start"
                  name="crescent"
                  aria-hidden="true"
                />
                <HubIcon
                  v-else-if="submitIcon"
                  slot="start"
                  :name="submitIcon"
                />
                {{ submitText }}
              </ion-button>
            </template>
          </slot>
        </div>
      </form>
    </div>
  </ion-modal>
</template>

<style>
/* Not scoped: Ionic renders the modal's own wrapper (`.ion-delegate-host`) and moves the modal to
   ion-app. Every rule hangs from `ion-modal.ep-form-modal`, so nothing leaks out.
   The caps are a share of the page the modal covers, never of the viewport: in Chrome on a tablet or a phone `vh`
   also counts the screen under the address bar, and the interface scale (a zoom on the page) makes `vh` and `vw`
   grow past the window. */
ion-modal.ep-form-modal {
  --width: 480px;
  --max-width: calc(100% - 32px);
  --height: auto;
  --max-height: calc(100% - 32px);
  --border-radius: var(--ep-radius, 14px);
  --box-shadow: var(--ep-shadow-modal);
}
ion-modal.ep-form-modal[data-size='sm'] { --width: 420px; }
ion-modal.ep-form-modal[data-size='lg'] { --width: 640px; }
ion-modal.ep-form-modal[data-size='xl'] { --width: 920px; }
/* Dark: the dialog stands out from what is behind it, alone and over another window (the shell's rule reads the token
   too). */
:root.ion-palette-dark ion-modal.ep-form-modal {
  --ion-backdrop-opacity: 0.6;
  --background: var(--ion-color-step-100, #1d2025);
}
:root.ion-palette-dark ion-modal.ep-form-modal::part(content) {
  border: 1px solid var(--ion-border-color, #26282e);
}
/* As tall as its content (Ionic's `.ion-page` would fill a fixed height), up to the window's cap: the window is a
   column its content shrinks to, so on a low screen the fields scroll between the title and the buttons instead of
   pushing the buttons out of the window. */
ion-modal.ep-form-modal::part(content) {
  display: flex;
  flex-direction: column;
}
ion-modal.ep-form-modal .ion-delegate-host {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  contain: content;
}
ion-modal.ep-form-modal ion-toolbar {
  --padding-start: 16px;
  --padding-end: 8px;
}
/* A number of the title goes whole to the next line rather than break after its hyphen; only one wider than the line
   breaks inside. */
ion-modal.ep-form-modal .ep-form-modal__whole {
  display: inline-block;
  max-width: 100%;
}
ion-modal.ep-form-modal .ep-form-modal__content,
ion-modal.ep-form-modal .ep-form-modal__form {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
ion-modal.ep-form-modal .ep-form-modal__form {
  margin: 0;
}
ion-modal.ep-form-modal .ep-form-modal__body {
  min-height: 0;
  overflow-y: auto;
}
ion-modal.ep-form-modal .ep-form-modal__body :is(ion-input, ion-textarea, ion-select) {
  scroll-margin-top: var(--ion-padding, 16px); /* a refusal scrolls to it: its floating label sticks out above */
}
ion-modal.ep-form-modal .ep-form-modal__error {
  margin-bottom: 16px;
}
/* The block a sheet opens on takes the focus so a phone's keyboard stays down and a screen reader starts there.
   Nobody presses it: Safari's ring around it would look like a field or an error. */
ion-modal.ep-form-modal [data-autofocus][tabindex='-1']:focus {
  outline: none;
}
ion-modal.ep-form-modal .ep-form-modal__reason {
  display: block;
}
ion-modal.ep-form-modal .ep-form-modal__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
ion-modal.ep-form-modal .ep-form-modal__footer ion-button {
  margin: 0;
}
/* Its own line above the buttons, at the side of Save. */
ion-modal.ep-form-modal .ep-form-modal__hint {
  flex-basis: 100%;
  margin: 0;
  text-align: end;
  font-size: 0.85rem;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
ion-modal.ep-form-modal .ep-form-modal__cancel {
  --color: var(--ion-text-color);
}
/* What is chosen, at the start of a footer set apart from the fields; the buttons stay at its end. */
ion-modal.ep-form-modal .ep-form-modal__footer--summary {
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--ion-border-color, #e5e7eb);
}
ion-modal.ep-form-modal .ep-form-modal__summary {
  flex: 1 1 auto;
  min-width: 0;
}
/* What a select has chosen takes the lines it needs. On one line it sets the select's minimum width, and a form's
   one-column grid grows to it, every field with it, past the dialog. Here it holds for a select without
   `fill` too; the outlined ones, in and out of a dialog, and the room under their label are the shared theme's (polish.css). */
ion-modal.ep-form-modal ion-select::part(text) {
  white-space: normal;
}

/* Phone: a form is a sheet from the bottom as tall as its fields, up to 90% of the page, the fields
   scrolling between the title and the buttons. A long form (`fullscreen`) takes the whole screen, its fields
   filling it between the title and the buttons. A confirmation (`card`) keeps the centred card. */
@media (max-width: 639.98px) {
  ion-modal.ep-form-modal[data-phone-layout='sheet'] {
    --width: 100%;
    --max-width: 100%;
    --height: auto;
    --max-height: 90%;
    --border-radius: var(--ep-radius-sheet-top, 18px 18px 0 0);
    align-items: flex-end;
  }
  ion-modal.ep-form-modal[data-phone-layout='fullscreen'] {
    --width: 100%;
    --max-width: 100%;
    --height: 100%;
    --max-height: 100%;
    --border-radius: 0;
  }
  ion-modal.ep-form-modal[data-phone-layout='fullscreen']
    :is(.ion-delegate-host, .ep-form-modal__content, .ep-form-modal__form, .ep-form-modal__body) {
    flex: 1 1 auto;
  }
  ion-modal.ep-form-modal:not([data-phone-layout='card']) .ep-form-modal__footer {
    padding-bottom: calc(var(--ion-padding, 16px) + var(--ion-safe-area-bottom, 0px));
  }
  ion-modal.ep-form-modal .ep-form-modal__summary {
    flex-basis: 100%;
  }
}
</style>
