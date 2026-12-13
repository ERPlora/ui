<script setup lang="ts">
import { IonButton, IonTextarea } from '@ionic/vue';
import { computed } from 'vue';

import { shellLocale } from '../../shell/i18n';
import InlineFeedback from '../InlineFeedback/InlineFeedback.vue';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.inbox, es: es.inbox } as const;

const props = withDefaults(
  defineProps<{
    /** The note being written (`v-model`). */
    modelValue: string;
    /** The last note is being saved. */
    pending?: boolean;
    /** Why the last note was not added. */
    error?: string;
    maxlength?: number;
    /** «Cancel» before «Add note», for a composer that folds. */
    cancelable?: boolean;
    /** Prefix of the parts' test ids: `-note` (the box), `-note-error`, `-cancel-note` and `-add-note`. */
    testid?: string;
  }>(),
  { pending: false, error: undefined, maxlength: 5000, cancelable: false, testid: undefined },
);

const emit = defineEmits<{
  'update:modelValue': [text: string];
  /** The note to add, without its surrounding blanks. */
  submit: [text: string];
  cancel: [];
}>();

const locale = useComponentLocale();
const words = computed(() => CATALOGUES[shellLocale(locale.value)]);
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);
const note = computed(() => props.modelValue.trim());
const ready = computed(() => !!note.value && !props.pending);

function submit(): void {
  if (ready.value) emit('submit', note.value);
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  submit();
}
</script>

<template>
  <div class="inbox-note-form">
    <ion-textarea
      :value="modelValue"
      :data-testid="part('note')"
      :label="words.note"
      :placeholder="words.notePlaceholder"
      label-placement="floating"
      fill="outline"
      mode="md"
      :auto-grow="true"
      :rows="2"
      :maxlength="maxlength"
      @ion-input="emit('update:modelValue', String($event.detail.value ?? ''))"
      @keydown="onKey"
    />
    <InlineFeedback
      v-if="error"
      tone="danger"
      :data-testid="part('note-error')"
    >
      {{ error }}
    </InlineFeedback>
    <div class="inbox-note-form__actions">
      <ion-button
        v-if="cancelable"
        fill="clear"
        :data-testid="part('cancel-note')"
        @click="emit('cancel')"
      >
        {{ words.cancelNote }}
      </ion-button>
      <ion-button
        :data-testid="part('add-note')"
        :disabled="!ready"
        @click="submit"
      >
        {{ words.addNote }}
      </ion-button>
    </div>
  </div>
</template>

<style scoped>
.inbox-note-form {
  display: grid;
  gap: 0.5rem;
}
.inbox-note-form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
}
</style>
