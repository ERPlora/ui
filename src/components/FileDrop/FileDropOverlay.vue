<script setup lang="ts">
// On the body, so it covers the side menu and the bar too, below the toasts.
import { IonIcon } from '@ionic/vue';

import { ionIconSrc } from '../../shell/icons';

defineProps<{ heading: string; hint?: string; testid?: string }>();

const icon = ionIconSrc('cloud-upload-outline');
</script>

<template>
  <Teleport to="body">
    <div
      class="file-drop"
      :data-testid="testid"
    >
      <div
        class="file-drop__card"
        role="status"
      >
        <span class="file-drop__icon">
          <ion-icon
            :icon="icon"
            aria-hidden="true"
          />
        </span>
        <strong>{{ heading }}</strong>
        <span
          v-if="hint"
          class="file-drop__hint"
        >{{ hint }}</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.file-drop {
  position: fixed;
  inset: 0;
  z-index: 50000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--ep-scrim);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  pointer-events: none;
}
.file-drop__card {
  width: min(440px, 100%);
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 40px 32px;
  border: 2px dashed var(--ep-primary-text);
  border-radius: var(--ep-radius-lg);
  background: var(--ion-card-background);
  box-shadow: var(--ep-shadow-modal);
  color: var(--ion-text-color);
  text-align: center;
}
.file-drop__icon {
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 44px;
}
.file-drop__card strong {
  font-size: 1.25rem;
  line-height: 1.3;
}
.file-drop__hint {
  color: var(--ep-text-muted);
  font-size: 0.9375rem;
}
</style>
