<script setup lang="ts">
// The sheet of `FilePicker`: where the file comes from, each place with its icon and its words, and «Cancel». It only
// says what was tapped, at the moment of the tap: the picker opens the device's own screen inside that same tap, as
// Chrome on Android asks.
import { IonItem, IonLabel, IonList, IonModal } from '@ionic/vue';
import { useId } from 'vue';
import { useI18n } from 'vue-i18n';

import HubIcon from '../../shell/HubIcon.vue';
import en from './locales/en.json';
import es from './locales/es.json';
import type { FilePickerOption } from './types';

defineProps<{
  open: boolean;
  /** What the field is for («Attach», «Import products»): the sheet's name. */
  title: string;
  options: readonly FilePickerOption[];
  /** `<testid>-sheet` on the sheet, `-option-<camera|photos|device|source id>` and `-cancel` on its rows. */
  testid?: string;
}>();

const emit = defineEmits<{ 'update:open': [open: boolean]; choose: [option: FilePickerOption] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const titleId = useId();

const DEVICE_ICONS = { camera: 'lucide:camera', photos: 'ion:image-outline', device: 'ion:phone-portrait-outline' } as const;

const key = (option: FilePickerOption): string => (option.kind === 'source' ? option.source.id : option.kind);
const label = (option: FilePickerOption): string => (option.kind === 'source' ? option.source.label : t(`filePicker.${option.kind}`));
const icon = (option: FilePickerOption): string => (option.kind === 'source' ? option.source.icon : DEVICE_ICONS[option.kind]);
</script>

<template>
  <ion-modal
    class="file-picker-sheet"
    :is-open="open"
    :initial-breakpoint="1"
    :breakpoints="[0, 1]"
    :aria-labelledby="titleId"
    :data-testid="testid && `${testid}-sheet`"
    @will-dismiss="emit('update:open', false)"
  >
    <div class="file-picker-sheet__body">
      <h2
        :id="titleId"
        class="file-picker-sheet__title"
      >
        {{ title }}
      </h2>
      <ion-list lines="none">
        <ion-item
          v-for="option in options"
          :key="key(option)"
          button
          :detail="false"
          :data-testid="testid && `${testid}-option-${key(option)}`"
          @click="emit('choose', option)"
        >
          <HubIcon
            slot="start"
            :name="icon(option)"
            aria-hidden="true"
          />
          <ion-label>
            {{ label(option) }}
            <!-- Android's explorer has no button to come back: with gesture navigation nobody guesses Back. -->
            <p
              v-if="option.kind === 'device'"
              class="file-picker-sheet__hint"
            >
              {{ t('filePicker.deviceHint') }}
            </p>
          </ion-label>
        </ion-item>
      </ion-list>
      <hr class="file-picker-sheet__rule">
      <ion-item
        button
        lines="none"
        class="file-picker-sheet__cancel"
        :detail="false"
        :data-testid="testid && `${testid}-cancel`"
        @click="emit('update:open', false)"
      >
        <HubIcon
          slot="start"
          name="ion:close"
          aria-hidden="true"
        />
        <ion-label>{{ t('filePicker.cancel') }}</ion-label>
      </ion-item>
    </div>
  </ion-modal>
</template>

<style scoped>
/* Ionic's auto-height sheet, as tall as its rows and never wider than a phone: on a tablet it stays a bottom sheet in
   the middle. Ionic Vue wraps the content in a `.ion-page` of its own (no scope attribute): reached with :deep. */
.file-picker-sheet {
  --height: auto;
  --max-height: calc(100% - 32px);
  --width: 100%;
  --max-width: 500px;
}

.file-picker-sheet::part(content) {
  display: flex;
  flex-direction: column;
}

.file-picker-sheet :deep(.ion-page) {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  contain: content;
}

.file-picker-sheet__body {
  overflow: auto;
  padding: 4px 0 calc(8px + var(--ion-safe-area-bottom, 0px));
}

.file-picker-sheet__title {
  margin: 0;
  padding: 16px 20px 8px;
  color: var(--ep-text-muted);
  font-size: 0.875rem;
  font-weight: 600;
}

.file-picker-sheet ion-item {
  --min-height: 52px;
  --padding-start: 20px;
  font-size: 1rem;
}

.file-picker-sheet ion-item ion-icon {
  margin-inline-end: 24px;
  color: var(--ep-primary-text, var(--ion-color-primary));
  font-size: 1.5rem;
}

.file-picker-sheet ion-label {
  white-space: normal;
}

.file-picker-sheet__hint {
  margin: 2px 0 0;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  white-space: normal;
}

.file-picker-sheet__cancel ion-icon {
  color: var(--ep-text-muted);
}

.file-picker-sheet__rule {
  height: 1px;
  margin: 4px 0;
  border: 0;
  background: var(--ep-border);
}
</style>
