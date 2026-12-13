<script setup lang="ts">
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import UserAvatar from '../UserAvatar/UserAvatar.vue';
import en from './locales/en.json';
import es from './locales/es.json';

const props = withDefaults(
  defineProps<{
    /** Whose draft it is. */
    author: string;
    /** When it was saved, as the page writes it on the business's clock («yesterday 19:32»). */
    time?: string;
    /** They are writing it right now. */
    typing?: boolean;
    /** The person looking may take it over. */
    canTake?: boolean;
    /** It is being taken. */
    pending?: boolean;
    /** The line's test id; its button carries `<testid>-take`. */
    testid?: string;
  }>(),
  { time: '', typing: false, canTake: false, pending: false, testid: undefined },
);

const emit = defineEmits<{ take: [] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const text = computed(() =>
  props.typing ? t('inbox.draft.typing', { name: props.author }) : t('inbox.draft.of', { name: props.author, time: props.time }),
);
</script>

<template>
  <div
    class="inbox-draft-line"
    :data-tone="typing ? 'info' : 'warning'"
    :data-testid="testid"
  >
    <UserAvatar
      :name="author"
      size="sm"
      decorative
    />
    <span
      class="inbox-draft-line__text"
      role="status"
    >{{ text }}</span>
    <span
      v-if="typing"
      class="inbox-draft-line__dots"
      aria-hidden="true"
    ><i /><i /><i /></span>
    <ion-button
      v-if="canTake"
      fill="outline"
      size="small"
      class="inbox-draft-line__take"
      :disabled="pending"
      :data-testid="testid ? `${testid}-take` : undefined"
      @click="emit('take')"
    >
      <ion-spinner
        v-if="pending"
        slot="start"
        name="crescent"
        aria-hidden="true"
      />
      {{ t('inbox.draft.take') }}
    </ion-button>
  </div>
</template>

<style scoped>
.inbox-draft-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-height: var(--ep-touch-min);
  padding: 6px 8px 6px 12px;
  border-radius: var(--ep-radius-md);
  color: var(--ion-text-color);
  font-size: 0.875rem;
}
.inbox-draft-line[data-tone='warning'] {
  background: var(--ep-warning-tint);
}
.inbox-draft-line[data-tone='info'] {
  background: var(--ep-primary-tint);
  font-weight: 600;
}
.inbox-draft-line__text {
  flex: 1 1 12rem;
  min-width: 0;
}
.inbox-draft-line__dots {
  display: inline-flex;
  gap: 3px;
  margin-inline-end: 6px;
}
.inbox-draft-line__dots i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--ep-primary-text);
  animation: inbox-draft-line-pulse 1.2s infinite;
}
.inbox-draft-line__dots i:nth-child(2) {
  animation-delay: 0.2s;
}
.inbox-draft-line__dots i:nth-child(3) {
  animation-delay: 0.4s;
}
.inbox-draft-line__take {
  min-height: var(--ep-touch-min);
  margin: 0;
}
@keyframes inbox-draft-line-pulse {
  50% {
    opacity: 0.3;
  }
}
@media (prefers-reduced-motion: reduce) {
  .inbox-draft-line__dots i {
    animation: none;
  }
}
</style>
