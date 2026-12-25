<script setup lang="ts">
// The ± button at the end of a field where a figure can be negative (a supplement in MoneyInput, a coordinate in
// DecimalInput): a phone's decimal and number keyboards have no minus, so the sign is changed with it.
import { IonButton } from '@ionic/vue';

const props = withDefaults(
  defineProps<{
    /** Its accessible name and its title. */
    label: string;
    testid?: string;
    disabled?: boolean;
  }>(),
  { testid: undefined, disabled: false },
);
const text = defineModel<string>({ required: true });

/** The same figure with the other sign: «1,50» ↔ «-1,50»; a typed «+» becomes «-». */
function toggleSign(): void {
  if (props.disabled) return;
  const typed = text.value.trim();
  if (/^[-−]/.test(typed)) text.value = typed.slice(1).trimStart();
  else text.value = `-${typed.replace(/^\+/, '').trimStart()}`;
}
</script>

<template>
  <ion-button
    slot="end"
    type="button"
    fill="clear"
    size="small"
    :disabled="disabled"
    :data-testid="testid"
    :aria-label="label"
    :title="label"
    @click="toggleSign"
  >
    ±
  </ion-button>
</template>
