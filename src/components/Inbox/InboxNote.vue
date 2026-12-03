<script setup lang="ts">
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import { shellLocale } from '../../shell/i18n';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.inbox, es: es.inbox } as const;

const props = withDefaults(
  defineProps<{
    text: string;
    /** Who wrote it, by name. */
    author: string;
    /** When it was written (ISO 8601), for the `<time>` element. */
    at: string;
    /** That moment as the page shows it. */
    time: string;
    /** The person looking may delete it. */
    canDelete?: boolean;
    /** The note's test id; its bin is `<testid>-delete`. */
    testid?: string;
  }>(),
  { canDelete: false, testid: undefined },
);

const emit = defineEmits<{ delete: [] }>();

const locale = useComponentLocale();
const words = computed(() => CATALOGUES[shellLocale(locale.value)]);
const binTestid = computed(() => (props.testid ? `${props.testid}-delete` : undefined));
</script>

<template>
  <article
    class="inbox-note"
    data-side="note"
    :data-testid="testid"
  >
    <span class="inbox-note__kind">{{ words.note }}</span>
    <p class="inbox-note__text">
      {{ text }}
    </p>
    <span class="inbox-note__meta">
      <span>{{ author }}</span>
      <time :datetime="at">{{ time }}</time>
      <ion-button
        v-if="canDelete"
        class="inbox-note__delete"
        fill="clear"
        :data-testid="binTestid"
        :aria-label="words.deleteNote"
        :title="words.deleteNote"
        @click="emit('delete')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:trash-outline"
        />
      </ion-button>
    </span>
  </article>
</template>

<style scoped>
.inbox-note {
  --note: var(--ep-warning-tint, #fcf5e3);
  --note-text: var(--ion-text-color, #1a1c20);
  /* The muted grey alone falls just under AA on the yellow of some palettes; a touch of the text colour lifts it. */
  --note-muted: color-mix(in srgb, var(--ep-text-muted, #646b78) 80%, var(--note-text));
  --note-bin: var(--ep-danger-text, #b42f3f);
  align-self: center;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  max-width: min(38rem, 85%);
  padding: 0.45rem 0.7rem;
  border: 1px dashed var(--ion-color-warning-shade, #ce9c25);
  border-radius: var(--ep-radius-md, 12px);
  background: var(--note);
  color: var(--note-text);
}
.inbox-note__kind {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--note-muted);
}
.inbox-note__text {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.inbox-note__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  color: var(--note-muted);
}
/* The theme gives an icon-only button its touch target; the negative margin keeps it from opening up the line. */
.inbox-note__delete {
  --color: var(--note-bin);
  margin-block: -8px;
  margin-inline: 0;
}
</style>
