<script setup lang="ts">
import { IonButton, IonContent, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import { vNativeAria } from '../../shell/native-aria';
import { formatTimeOfDay } from '../format/timeOfDay';
import en from './locales/en.json';
import es from './locales/es.json';
import { tomorrowAt } from './sendLater';
import SendLaterDialog from './SendLaterDialog.vue';

const props = withDefaults(
  defineProps<{
    /** The business's IANA time zone: «tomorrow» and its hours are on its clock. */
    timeZone: string;
    /** The latest instant that can be scheduled (ISO 8601), like the end of WhatsApp's 24 hours. */
    max?: string;
    /** A line under the day in «Pick date and time»: why there is a latest instant. */
    notice?: string;
    disabled?: boolean;
    /** The clock opens «Pick date and time» at once, without the menu: for a channel whose window leaves tomorrow's
     *  hours out, as WhatsApp's 24 hours. */
    pickOnly?: boolean;
    /** «Now»; the device's clock when the menu opens, unless a test pins it. */
    now?: Date;
    /** The button's test id; the options carry `-morning`, `-noon` and `-pick`, and the dialog `-dialog`. */
    testid?: string;
  }>(),
  { max: undefined, notice: undefined, disabled: false, pickOnly: false, now: undefined, testid: undefined },
);

const emit = defineEmits<{ schedule: [at: string] }>();

const { t, locale } = useI18n({ useScope: 'local', messages: { en, es } });
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);

const menuOpen = ref(false);
const anchor = ref<Event>();
const picking = ref(false);
const openedAt = ref(new Date());
let afterMenu: (() => void) | undefined;

const QUICK = [
  { id: 'morning', time: '08:00', icon: 'ion:sunny-outline' },
  { id: 'noon', time: '13:00', icon: 'ion:partly-sunny-outline' },
] as const;

const quick = computed(() =>
  QUICK.map((option) => {
    const at = tomorrowAt(openedAt.value, props.timeZone, option.time);
    const label = t('inbox.sendLater.tomorrowAt', { time: formatTimeOfDay(option.time, locale.value) });
    return { ...option, at, label, late: !!props.max && at > new Date(props.max) };
  }),
);

function openMenu(event: Event): void {
  openedAt.value = props.now ?? new Date();
  if (props.pickOnly) {
    picking.value = true;
    return;
  }
  anchor.value = event;
  menuOpen.value = true;
}

function pickQuick(at: Date): void {
  emit('schedule', at.toISOString());
  menuOpen.value = false;
}

// The dialog opens once the menu has gone, so it takes the keyboard; the open state follows the start of the closing.
function pickOwn(): void {
  afterMenu = () => (picking.value = true);
  menuOpen.value = false;
}

function onMenuGone(): void {
  const action = afterMenu;
  afterMenu = undefined;
  action?.();
}
</script>

<template>
  <ion-button
    v-native-aria="{ 'aria-haspopup': pickOnly ? 'dialog' : 'menu' }"
    fill="clear"
    class="send-later"
    :disabled="disabled"
    :aria-label="t('inbox.sendLater.label')"
    :title="t('inbox.sendLater.label')"
    :data-testid="testid"
    @click="openMenu"
  >
    <HubIcon
      slot="icon-only"
      name="ion:time-outline"
    />
  </ion-button>
  <ion-popover
    :is-open="menuOpen"
    :event="anchor"
    @will-dismiss="menuOpen = false"
    @did-dismiss="onMenuGone"
  >
    <ion-content>
      <ion-list lines="none">
        <ion-item
          v-for="option in quick"
          :key="option.id"
          :button="true"
          :detail="false"
          :disabled="option.late"
          :data-testid="part(option.id)"
          @click="!option.late && pickQuick(option.at)"
        >
          <HubIcon
            slot="start"
            :name="option.icon"
          />
          <ion-label>{{ option.label }}</ion-label>
        </ion-item>
        <ion-item
          :button="true"
          :detail="false"
          :data-testid="part('pick')"
          @click="pickOwn"
        >
          <HubIcon
            slot="start"
            name="ion:calendar-outline"
          />
          <ion-label>{{ t('inbox.sendLater.pick') }}</ion-label>
        </ion-item>
      </ion-list>
    </ion-content>
  </ion-popover>
  <SendLaterDialog
    v-model:open="picking"
    :time-zone="timeZone"
    :now="openedAt"
    :max="max"
    :notice="notice"
    :testid="part('dialog')"
    @schedule="emit('schedule', $event)"
  />
</template>

<style scoped>
.send-later {
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
