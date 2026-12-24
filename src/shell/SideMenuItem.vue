<script setup lang="ts">
// One entry of the side menu. Ionic hands an item's name to the link it draws inside only once, as it loads, so the
// name goes through v-native-aria: after a change of language without reloading, the rail of icons is heard in it.
import { IonItem, IonLabel, IonMenuToggle } from '@ionic/vue';

import HubIcon from './HubIcon.vue';
import { vNativeAria } from './native-aria';

defineOptions({ inheritAttrs: false });

defineProps<{
  to: string;
  label: string;
  icon: string;
  active: boolean;
}>();
</script>

<template>
  <ion-menu-toggle :auto-hide="false">
    <ion-item
      v-native-aria="{ 'aria-label': label }"
      v-bind="$attrs"
      button
      class="nav-item"
      :class="{ selected: active }"
      :router-link="to"
      router-direction="root"
      :detail="false"
      :title="label"
      :aria-current="active ? 'page' : undefined"
    >
      <HubIcon
        slot="start"
        class="nav-icon"
        :name="icon"
      />
      <ion-label class="nav-label">
        {{ label }}
      </ion-label>
    </ion-item>
  </ion-menu-toggle>
</template>
