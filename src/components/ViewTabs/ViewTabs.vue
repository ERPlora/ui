<script setup lang="ts" generic="V extends string">
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

import type { ViewTab } from './useViewQuery';

const props = defineProps<{ views: readonly ViewTab<V>[]; label: string; testid: string; modelValue: V }>();
const emit = defineEmits<{ 'update:modelValue': [view: V] }>();

function onChange(event: CustomEvent<{ value?: string | number }>): void {
  const chosen = props.views.find((tab) => tab.id === event.detail.value);
  if (chosen && chosen.id !== props.modelValue) emit('update:modelValue', chosen.id);
}
</script>

<template>
  <ion-segment
    class="view-tabs"
    scrollable
    :value="modelValue"
    :aria-label="label"
    :data-testid="testid"
    @ion-change="onChange"
  >
    <ion-segment-button
      v-for="tab in views"
      :key="tab.id"
      :value="tab.id"
      :data-testid="`${testid}-${tab.id}`"
    >
      <ion-label>{{ tab.label }}</ion-label>
    </ion-segment-button>
  </ion-segment>
</template>

<style scoped>
.view-tabs {
  flex: none;
  width: 100%;
  max-width: 520px;
}
.view-tabs ion-segment-button {
  min-height: var(--ep-touch-min);
}
</style>
