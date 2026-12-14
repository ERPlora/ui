<script setup lang="ts">
// One line under the panel's header: what the open page has open, cut with «…» when it does not fit.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import type { AssistantPageContext } from './useAssistantPageContext';

const props = defineProps<{ context: AssistantPageContext }>();

const { t } = useI18n({ useScope: 'global' });

const whole = computed(() => [props.context.title, props.context.subtitle].filter(Boolean).join(' · '));
</script>

<template>
  <p
    class="assistant-page-context"
    role="note"
    data-testid="assistant-page-context"
    :aria-label="t('assistant.pageContext')"
    :title="whole"
  >
    <HubIcon
      class="assistant-page-context-icon"
      :name="context.icon"
    />
    <strong class="assistant-page-context-title">{{ context.title }}</strong> <span
      v-if="context.subtitle"
      class="assistant-page-context-subtitle"
    >· {{ context.subtitle }}</span>
  </p>
</template>

<style scoped>
.assistant-page-context {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 8px 16px;
  border-bottom: 1px solid var(--ep-border, var(--ion-border-color, #e3e5e8));
  background: var(--ep-surface-muted);
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  line-height: 1.4;
}
.assistant-page-context-icon {
  flex: none;
  margin-right: 4px;
  font-size: 1rem;
}
/* A long title gives way first, so who it is with stays in sight. */
.assistant-page-context-title,
.assistant-page-context-subtitle {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.assistant-page-context-title {
  flex: 0 1 auto;
  color: var(--ion-text-color, #1a1c20);
  font-weight: 650;
}
.assistant-page-context-subtitle {
  flex: 0 0 auto;
  max-width: 50%;
}
</style>
