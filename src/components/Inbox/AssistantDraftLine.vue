<script setup lang="ts">
// Under a text the assistant wrote and the person has not touched: whose it is, and «Undo».
import { IonButton } from '@ionic/vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import en from './locales/en.json';
import es from './locales/es.json';

defineProps<{ disabled?: boolean; testid?: string }>();
const emit = defineEmits<{ undo: [] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
</script>

<template>
  <div
    class="assistant-draft-line"
    :data-testid="testid && `${testid}-assistant-draft`"
  >
    <HubIcon name="ion:sparkles-outline" />
    <span class="assistant-draft-line__grow">{{ t('inbox.composer.assistantDraft') }}</span>
    <ion-button
      fill="clear"
      size="small"
      :disabled="disabled"
      :data-testid="testid && `${testid}-undo-assistant`"
      @click="emit('undo')"
    >
      {{ t('inbox.composer.undo') }}
    </ion-button>
  </div>
</template>

<style scoped>
.assistant-draft-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  padding: 4px 6px 4px 14px;
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 0.8125rem;
  font-weight: 650;
}
.assistant-draft-line__grow {
  flex: 1;
}
.assistant-draft-line ion-button {
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
