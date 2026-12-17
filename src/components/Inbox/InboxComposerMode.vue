<script setup lang="ts">
import { IonButton, IonContent, IonItem, IonLabel, IonList, IonPopover, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed, ref } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import type { InboxComposerMode } from './types';

const props = withDefaults(
  defineProps<{
    modes: readonly InboxComposerMode[];
    mode: string;
    disabled?: boolean;
    /** Prefix of the test ids: `-mode`, the segment or the button, and `-mode-<value>`, each option. */
    testid?: string;
  }>(),
  { disabled: false, testid: undefined },
);

const emit = defineEmits<{ 'update:mode': [mode: string] }>();

const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);
/** Two ways (reply and an internal note) are one tap apart; more go in a menu. */
const segmented = computed(() => props.modes.length < 3);
const current = computed(() => props.modes.find((each) => each.value === props.mode) ?? props.modes[0]);
const open = ref(false);
const anchor = ref<Event>();
/** The way picked in the menu, told once the menu has closed: a page that swaps the composer for it leaves no menu
 *  behind on the screen. */
let picked: string | null = null;

function show(event: Event): void {
  anchor.value = event;
  open.value = true;
}

function tell(value: string): void {
  if (value !== props.mode) emit('update:mode', value);
}

function pick(value: string): void {
  picked = value;
  open.value = false;
}

function closed(): void {
  const value = picked;
  picked = null;
  if (value !== null) tell(value);
}
</script>

<template>
  <ion-segment
    v-if="segmented"
    mode="md"
    class="inbox-composer-mode__segment"
    :value="current.value"
    :disabled="disabled"
    :data-testid="part('mode')"
    @ion-change="tell(String($event.detail.value))"
  >
    <ion-segment-button
      v-for="each in modes"
      :key="each.value"
      :value="each.value"
      :data-testid="part(`mode-${each.value}`)"
    >
      <ion-label>{{ each.label }}</ion-label>
    </ion-segment-button>
  </ion-segment>
  <ion-button
    v-else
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
    v-if="!segmented"
    :is-open="open"
    :event="anchor"
    @will-dismiss="open = false"
    @did-dismiss="closed"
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
.inbox-composer-mode__segment {
  max-width: 20rem;
}
.inbox-composer-mode__segment ion-segment-button {
  min-height: var(--ep-touch-min);
  text-transform: none;
  letter-spacing: 0;
}
.inbox-composer-mode {
  min-height: var(--ep-touch-min);
  margin: 0;
  text-transform: none;
  letter-spacing: 0;
  font-weight: 600;
}
</style>
