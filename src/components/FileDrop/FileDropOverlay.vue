<script setup lang="ts">
// Laid over the nearest positioned element while files are dragged over it.
import { IonIcon } from '@ionic/vue';

import { ionIconSrc } from '../../shell/icons';

defineProps<{ heading: string; hint?: string; testid?: string }>();

const icon = ionIconSrc('cloud-upload-outline');
</script>

<template>
  <div
    class="file-drop ep-glass"
    :data-testid="testid"
  >
    <div class="file-drop__notice">
      <ion-icon
        :icon="icon"
        aria-hidden="true"
      />
      <strong>{{ heading }}</strong>
      <span
        v-if="hint"
        class="file-drop__hint"
      >{{ hint }}</span>
    </div>
  </div>
</template>

<style scoped>
.file-drop {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--ep-primary-text);
  border-radius: var(--ep-radius-lg);
  pointer-events: none;
}
/* A long list is taller than the screen: the notice stays where it can be read. */
.file-drop__notice {
  position: sticky;
  top: 24px;
  bottom: 24px;
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 24px 16px;
  text-align: center;
}
.file-drop__notice ion-icon {
  color: var(--ep-primary-text);
  font-size: 48px;
}
.file-drop__notice strong {
  font-size: 1.125rem;
}
.file-drop__hint {
  color: var(--ep-text-muted);
}
</style>
