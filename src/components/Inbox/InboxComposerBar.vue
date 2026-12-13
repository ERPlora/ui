<script setup lang="ts">
import { IonButton } from '@ionic/vue';

import HubIcon from '../../shell/HubIcon.vue';
import type { InboxComposerMode } from './types';

const props = defineProps<{
  modes: readonly InboxComposerMode[];
  /** The line that invites to write in the first way. */
  invite: string;
  testid?: string;
}>();

const emit = defineEmits<{ open: [mode: string] }>();

const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);
</script>

<template>
  <div class="inbox-composer-bar">
    <button
      type="button"
      class="inbox-composer-bar__invite"
      :data-testid="part('invite')"
      @click="emit('open', modes[0].value)"
    >
      {{ invite }}
    </button>
    <ion-button
      v-for="mode in modes.slice(1)"
      :key="mode.value"
      fill="clear"
      color="medium"
      class="inbox-composer-bar__shortcut"
      :aria-label="mode.label"
      :title="mode.label"
      :data-testid="part(`shortcut-${mode.value}`)"
      @click="emit('open', mode.value)"
    >
      <HubIcon
        slot="icon-only"
        :name="mode.icon"
      />
    </ion-button>
  </div>
</template>

<style scoped>
.inbox-composer-bar {
  display: flex;
  align-items: center;
  gap: 2px;
}
.inbox-composer-bar__invite {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 48px;
  margin-inline-end: 4px;
  padding: 0 18px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-pill);
  background: var(--ion-card-background);
  color: var(--ep-text-muted);
  font: inherit;
  font-size: 0.9375rem;
  text-align: start;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: text;
}
.inbox-composer-bar__invite:hover {
  border-color: color-mix(in srgb, var(--ion-color-primary) 45%, var(--ep-border));
}
.inbox-composer-bar__invite:focus-visible {
  outline: none;
  box-shadow: var(--ep-focus-ring);
}
.inbox-composer-bar__shortcut {
  flex: none;
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
