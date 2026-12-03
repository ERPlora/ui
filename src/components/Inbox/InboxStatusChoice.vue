<script setup lang="ts">
import { IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed } from 'vue';

import { shellLocale } from '../../shell/i18n';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';
import type { InboxStatus } from './types';

const CATALOGUES = { en: en.inbox, es: es.inbox } as const;
const STATUSES: readonly InboxStatus[] = ['open', 'pending', 'closed'];

const props = defineProps<{
  status: InboxStatus;
  /** Prefix of the parts' test ids: `-choice` (the buttons) and `-open`, `-pending`, `-closed`. */
  testid?: string;
}>();

const emit = defineEmits<{ change: [status: InboxStatus] }>();

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);

function choose(value: unknown): void {
  const status = STATUSES.find((known) => known === value);
  if (status && status !== props.status) emit('change', status);
}
</script>

<template>
  <div class="inbox-status-choice">
    <span class="inbox-status-choice__label">{{ text.status }}</span>
    <ion-segment
      class="inbox-status-choice__buttons"
      mode="md"
      :value="status"
      :data-testid="part('choice')"
      @ion-change="choose($event.detail.value)"
    >
      <ion-segment-button
        v-for="option in STATUSES"
        :key="option"
        :value="option"
        :data-testid="part(option)"
      >
        {{ text.statuses[option] }}
      </ion-segment-button>
    </ion-segment>
  </div>
</template>

<style scoped>
.inbox-status-choice {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.35rem 0;
}
.inbox-status-choice__label {
  font-size: 0.85rem;
  font-weight: 600;
  min-width: 7rem;
}
.inbox-status-choice__buttons {
  max-width: 24rem;
}
</style>
