<script setup lang="ts">
// An action of the bar whose icon says it alone: in the bar, the icon, with its label as its accessible name and its
// title; listed in the bar «⋮» of a phone (useTopbarMenu), a row with its icon and its label, as a menu's options
// are, that acts once the menu has gone (a panel or a dialog opened while it leaves loses the keyboard to it).
// `pressed` makes it a toggle that says whether it is on. `showLabel` shows its label beside its icon in the bar too,
// for an action whose icon does not say it alone. Its other attributes (`data-testid`, a class) go to the button.
import { IonButton } from '@ionic/vue';

import HubIcon from './HubIcon.vue';
import { useTopbarMenu } from './topbar-menu';

// Without `pressed` it is no toggle: Vue would read a missing boolean as false.
const props = withDefaults(defineProps<{ icon: string; label: string; color?: string; pressed?: boolean; showLabel?: boolean }>(), {
  color: undefined,
  pressed: undefined,
  showLabel: false,
});
const emit = defineEmits<{ press: [] }>();
const menu = useTopbarMenu();

function press(): void {
  if (menu) menu.closeThen(() => emit('press'));
  else emit('press');
}
</script>

<template>
  <ion-button
    :aria-label="label"
    :title="showLabel ? undefined : label"
    :aria-pressed="props.pressed === undefined ? undefined : String(props.pressed)"
    :color="color"
    @click="press"
  >
    <template v-if="menu || showLabel">
      <HubIcon
        slot="start"
        :name="icon"
      />
      {{ label }}
    </template>
    <HubIcon
      v-else
      slot="icon-only"
      :name="icon"
    />
  </ion-button>
</template>
