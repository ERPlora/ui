<script setup lang="ts">
import { useI18n } from 'vue-i18n';

const { t } = useI18n({ useScope: 'global' });
</script>

<template>
  <span
    class="assistant-dots"
    role="status"
    data-testid="assistant-writing"
    :aria-label="t('assistant.writing')"
  ><i /><i /><i /></span>
</template>

<style scoped>
.assistant-dots {
  display: inline-flex;
  gap: 4px;
  padding: 4px 0;
}
.assistant-dots i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ion-color-medium);
  animation: assistant-dot 1.2s infinite ease-in-out;
}
.assistant-dots i:nth-child(2) {
  animation-delay: 0.2s;
}
.assistant-dots i:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes assistant-dot {
  0%,
  80%,
  100% {
    opacity: 0.3;
  }
  40% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .assistant-dots i {
    animation: none;
  }
}
</style>
