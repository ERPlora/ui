<script setup lang="ts">
import { IonButton, IonContent, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { computed, ref } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import type { InboxComposerMode } from './types';

const props = withDefaults(
  defineProps<{
    modes: readonly InboxComposerMode[];
    mode: string;
    disabled?: boolean;
    /** Prefix of the test ids: `-mode`, the button, and `-mode-<value>`, each option. */
    testid?: string;
  }>(),
  { disabled: false, testid: undefined },
);

const emit = defineEmits<{ 'update:mode': [mode: string] }>();

const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);
const current = computed(() => props.modes.find((each) => each.value === props.mode) ?? props.modes[0]);
const open = ref(false);
const anchor = ref<Event>();

function show(event: Event): void {
  anchor.value = event;
  open.value = true;
}

function pick(value: string): void {
  open.value = false;
  if (value !== props.mode) emit('update:mode', value);
}
</script>

<template>
  <ion-button
    fill="clear"
    size="small"
    class="inbox-composer-mode"
    aria-haspopup="menu"
    :disabled="disabled"
    :data-testid="part('mode')"
    @click="show"
  >
    <HubIcon
      slot="start"
      :name="current.icon"
    />
    {{ current.label }}
    <HubIcon
      slot="end"
      name="ion:chevron-down-outline"
    />
  </ion-button>
  <ion-popover
    :is-open="open"
    :event="anchor"
    @will-dismiss="open = false"
  >
    <ion-content>
      <ion-list lines="none">
        <ion-item
          v-for="each in modes"
          :key="each.value"
          :button="true"
          :detail="false"
          :aria-current="each.value === current.value ? 'true' : undefined"
          :data-testid="part(`mode-${each.value}`)"
          @click="pick(each.value)"
        >
          <HubIcon
            slot="start"
            :name="each.icon"
          />
          <ion-label>{{ each.label }}</ion-label>
        </ion-item>
      </ion-list>
    </ion-content>
  </ion-popover>
</template>

<style scoped>
.inbox-composer-mode {
  min-height: var(--ep-touch-min);
  margin: 0;
  text-transform: none;
  letter-spacing: 0;
  font-weight: 600;
}
</style>
