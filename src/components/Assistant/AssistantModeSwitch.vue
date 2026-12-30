<script setup lang="ts">
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import type { AssistantMode } from './history';
import { MODE_ICONS } from './icons';

const MODES: readonly AssistantMode[] = ['server', 'browser'];

defineProps<{ mode: AssistantMode }>();
const emit = defineEmits<{ choose: [mode: AssistantMode] }>();

const { t } = useI18n({ useScope: 'global' });

function pick(value: unknown): void {
  const picked = MODES.find((known) => known === value);
  if (picked) emit('choose', picked);
}
</script>

<template>
  <ion-segment
    mode="md"
    class="assistant-mode"
    data-testid="assistant-mode"
    :value="mode"
    :aria-label="t('assistant.mode.label')"
    @ion-change="pick($event.detail.value)"
  >
    <ion-segment-button
      v-for="option in MODES"
      :key="option"
      :value="option"
      layout="icon-start"
      :data-testid="`assistant-mode-${option}`"
    >
      <HubIcon :name="MODE_ICONS[option]" />
      <ion-label>{{ t(`assistant.mode.${option}`) }}</ion-label>
    </ion-segment-button>
  </ion-segment>
</template>

<style scoped>
.assistant-mode {
  /* Each option as wide as its word: at equal shares the header has no room left for its title on a 360 px phone. */
  grid-auto-columns: auto;
  justify-content: start;
  width: auto;
  padding: 0;
}
.assistant-mode ion-segment-button {
  --indicator-color: var(--ion-color-primary);
  --padding-start: 8px;
  --padding-end: 8px;
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
}
.assistant-mode ion-icon {
  margin: 0 4px 0 0;
  font-size: 16px;
}
</style>
