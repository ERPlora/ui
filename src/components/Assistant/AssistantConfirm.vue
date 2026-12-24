<script setup lang="ts">
// A normal write says its action (by the host's verb, `AssistantConfig.verbKey`), its app and all its data in one
// line (with no datum to show, its action and its app alone), and runs with one click; a dangerous one
// (`risk="high"`) lists every datum by its name and asks to type the word in the person's language, or how many
// records, before it runs (the server checks what was typed again). When its app declares a preview, it first says
// what will happen. A colour on the line goes beside its swatch, as its form paints it. Nothing runs on Cancel or Escape. It opens after mounting,
// because Ionic presents a modal only once it is in the page, and the last card stays painted while the dialog closes.
import { IonButton } from '@ionic/vue';
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { I18nT, useI18n } from 'vue-i18n';

import { ConfirmDialog } from '../ConfirmDialog';
import type { Money } from '../format/money';
import { type AssistantCard, cardParts, fieldLines } from './card';
import { assistantConfig, verbKeyOf } from './config';

const props = defineProps<{ card: AssistantCard | null; more: boolean; money?: Money }>();
const emit = defineEmits<{ decide: [accepted: boolean, typed: string, stop: boolean] }>();

const { t, locale } = useI18n({ useScope: 'global' });
const config = assistantConfig();
const open = ref(false);
const shown = shallowRef<AssistantCard | null>(null);
/** What the person typed on a dangerous card, as typed: the server checks it again. */
const typed = ref('');

function follow(card: AssistantCard | null): void {
  if (card) shown.value = card;
  open.value = card !== null;
}

onMounted(() => follow(props.card));
watch(() => props.card, follow);

const high = computed(() => shown.value?.risk === 'high');
const format = computed(() => ({ locale: locale.value, money: props.money ?? shown.value?.money ?? undefined, t }));
const action = computed(() => (shown.value ? t(verbKeyOf(config, shown.value.operation)) : ''));
/** A normal write's line, datum by datum; none on a dangerous one, which lists them. */
const parts = computed(() => (shown.value && !high.value ? cardParts(shown.value, format.value) : []));
/** The sentence of a card with no line: a dangerous one, or a normal one with no datum to show. */
const message = computed(() => {
  const card = shown.value;
  if (!card) return '';
  const key = high.value ? 'assistant.card.highMessage' : 'assistant.card.bareMessage';
  return t(key, { action: action.value, app: card.app_name });
});
const lines = computed(() => fieldLines(shown.value?.fields ?? [], format.value));
/** What it will do: a dangerous card only (a normal one is a single line). */
const preview = computed(() => (high.value ? fieldLines(shown.value?.preview ?? [], format.value) : []));

function decide(accepted: boolean, stop = false): void {
  const card = shown.value;
  if (!card || !open.value) return;
  open.value = false;
  emit('decide', accepted, accepted && high.value ? typed.value : '', stop);
}
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    v-model:typed="typed"
    :title="t('assistant.card.title')"
    :tone="high ? 'danger' : 'primary'"
    :confirm-label="t('assistant.card.run')"
    :cancel-label="t('assistant.card.cancel')"
    :consequences="high ? lines : []"
    :require-text="high && shown ? shown.confirm_word : undefined"
    testid="assistant-confirm"
    @confirm="decide(true)"
    @cancel="decide(false)"
  >
    <I18nT
      v-if="parts.length"
      keypath="assistant.card.message"
      tag="p"
      scope="global"
      class="assistant-confirm-text"
    >
      <template #action>
        {{ action }}
      </template>
      <template #app>
        {{ shown?.app_name }}
      </template>
      <template #line>
        <template
          v-for="(part, index) in parts"
          :key="index"
        >
          {{ index ? ' · ' : '' }}{{ part.text }}<span
            v-if="part.colour"
            class="assistant-confirm-swatch"
            :style="{ background: part.colour }"
            aria-hidden="true"
          />
        </template>
      </template>
    </I18nT>
    <p
      v-else
      class="assistant-confirm-text"
    >
      {{ message }}
    </p>
    <p
      v-if="shown?.count"
      class="assistant-confirm-text"
    >
      {{ t('assistant.card.count', { count: shown.count }) }}
    </p>
    <section
      v-if="preview.length"
      class="assistant-confirm-preview"
      data-testid="assistant-confirm-preview"
    >
      <h3 class="assistant-confirm-preview-title">
        {{ t('assistant.card.preview') }}
      </h3>
      <ul class="assistant-confirm-preview-lines">
        <li
          v-for="line in preview"
          :key="line"
        >
          {{ line }}
        </li>
      </ul>
    </section>
    <ion-button
      v-if="more"
      fill="clear"
      size="small"
      color="medium"
      data-testid="assistant-cancel-all"
      @click="decide(false, true)"
    >
      {{ t('assistant.card.cancelAll') }}
    </ion-button>
  </ConfirmDialog>
</template>

<style scoped>
.assistant-confirm-text {
  margin: 0 0 8px;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.assistant-confirm-swatch {
  display: inline-block;
  width: 0.9em;
  height: 0.9em;
  margin-inline-start: 0.3em;
  border: 1px solid var(--ion-border-color, #e5e3dd);
  border-radius: 50%;
  vertical-align: -0.1em;
}
.assistant-confirm-preview {
  margin: 4px 0 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--ion-color-light, #f4f5f8);
}
.assistant-confirm-preview-title {
  margin: 0 0 6px;
  font-size: 0.85rem;
  font-weight: 600;
}
.assistant-confirm-preview-lines {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
