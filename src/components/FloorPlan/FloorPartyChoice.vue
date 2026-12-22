<script setup lang="ts">
// At a table its reservations paint Reserved, whose party sits: one button per reservation and one with no
// reservation, so only the right hold is spent and the reservation picked is marked Seated.
import { IonButton, IonSpinner } from '@ionic/vue';
import { useId } from 'vue';

import { FLOOR_WALK_IN, type FloorParty } from './model';

defineProps<{
  question: string;
  parties: FloorParty[];
  /** The last button's words («No reservation»). */
  walkIn: string;
  /** Hooks: `<testid>-question`, `<testid>-<reservation id>` and `<testid>-walk-in`. */
  testid: string;
  /** The choice whose seat is on its way (a reservation's id or `FLOOR_WALK_IN`): every choice waits for it. */
  pending?: string;
}>();
const emit = defineEmits<{ pick: [choice: string] }>();

const questionId = useId();
</script>

<template>
  <div
    class="floor-party-choice"
    role="group"
    :aria-labelledby="questionId"
  >
    <p
      :id="questionId"
      class="floor-party-choice__question"
      :data-testid="`${testid}-question`"
    >
      {{ question }}
    </p>
    <ion-button
      v-for="choice in [...parties, { id: FLOOR_WALK_IN, text: walkIn }]"
      :key="choice.id"
      expand="block"
      fill="outline"
      :disabled="!!pending"
      :data-testid="`${testid}-${choice.id}`"
      @click="emit('pick', choice.id)"
    >
      <ion-spinner
        v-if="pending === choice.id"
        slot="start"
        name="crescent"
      />
      {{ choice.text }}
    </ion-button>
  </div>
</template>

<style scoped>
.floor-party-choice {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.floor-party-choice__question {
  margin: 0;
}
/* A long name breaks into even lines, never leaving «4 pax» alone on the last one. */
.floor-party-choice ion-button {
  min-height: 44px;
  margin: 0;
  text-wrap: balance;
}
</style>
