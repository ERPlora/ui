<script setup lang="ts">
// FilePicker — the file field behind a button that attaches, uploads or imports: the page keeps its own button and
// calls `open()`, and hears the files with `files`.
//   <ion-button @click="picker?.open()">…</ion-button>
//   <FilePicker ref="picker" :title="t('attach')" multiple @files="add" />
// On a computer or an iPhone it is the plain file field: `open()` is the device's own picker, as always. On Android a
// sheet asks first where the file comes from — the camera, the photos, the project's own places (`chrome.fileSources`
// of the shell, the Hub's files) and the device's files — with only what the field takes; a single one opens straight.
// Android only opens its screens inside the tap that asks for them, so every option opens its own in that same tap.
import { isPlatform } from '@ionic/vue';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { useShellConfig } from '../../shell/shell-config';
import { useSurface } from '../../shell/surface';
import { toastError } from '../../shell/toast';
import { focusedElement } from '../focus';
import { takesMedia } from './accept';
import { explorerAvailable, openExplorer } from './explorer';
import FilePickerSheet from './FilePickerSheet.vue';
import { useHistoryStep } from './historyStep';
import en from './locales/en.json';
import es from './locales/es.json';
import { pickerOptions } from './options';
import type { FilePickerOption, FileSource } from './types';

const props = withDefaults(
  defineProps<{
    /** What the field is for («Attach», «Import products»): the title of the sheet. */
    title: string;
    /** The file types it takes (`<input type="file" accept>` syntax); any by default. */
    accept?: string;
    multiple?: boolean;
    /** A field that only takes a photo from the camera: it opens the camera itself, never the sheet. */
    capture?: 'user' | 'environment';
    /** Offers the project's own places of files; off where the screen is that place (the Hub's Files). */
    appSources?: boolean;
    disabled?: boolean;
    /** `<testid>` on its file field, `-camera` and `-photos` on the others, `-sheet`, `-option-<key>` and `-cancel`. */
    testid?: string;
  }>(),
  { accept: '', multiple: false, capture: undefined, appSources: true, disabled: false, testid: undefined },
);

const emit = defineEmits<{ files: [files: File[]] }>();

const { t } = useI18n({ useScope: 'local', messages: { en, es } });
const tid = (part: string): string | undefined => (props.testid ? `${props.testid}-${part}` : undefined);

const android = isPlatform('android');
const { surface } = useSurface();
const chrome = useShellConfig().chrome;
const sources = computed<readonly FileSource[]>(() => (props.appSources ? (chrome?.fileSources?.() ?? []) : []));
const options = computed(() =>
  pickerOptions({ accept: props.accept, capture: props.capture }, { android, installedApp: surface.value === 'mobile' }, sources.value),
);

const device = useTemplateRef<HTMLInputElement>('device');
const camera = useTemplateRef<HTMLInputElement>('camera');
const photos = useTemplateRef<HTMLInputElement>('photos');
const sheetOpen = ref(false);
const sourceOpen = ref(false);
const shownSource = shallowRef<FileSource | null>(null);
/** What had the focus when it opened, which gets it back once everything is closed. */
let opener: HTMLElement | null = null;

const anythingOpen = (): boolean => sheetOpen.value || sourceOpen.value;
useHistoryStep(anythingOpen, () => {
  sheetOpen.value = false;
  sourceOpen.value = false;
});

// Ionic gives the focus back to what had it when the sheet opened, but not after the window opened from the sheet;
// and on the next task, not while a closing overlay still holds it.
watch(anythingOpen, (open) => {
  if (open) return;
  const back = opener;
  setTimeout(() => back?.isConnected && back.focus(), 0);
});

function deliver(files: File[]): void {
  if (files.length) emit('files', files);
}

function take(event: Event): void {
  const field = event.target as HTMLInputElement;
  const files = Array.from(field.files ?? []);
  // Ready for the next choice, the same file included.
  field.value = '';
  deliver(files);
}

async function fromExplorer(): Promise<void> {
  try {
    deliver(await openExplorer(props.multiple));
  } catch (failure) {
    console.warn('[file-picker] the explorer could not give the file', failure);
    toastError(t('filePicker.unreadable'));
  }
}

/** The device's files: on Android, for a field that takes photos, the explorer opens straight on every file; the file
 *  field would first offer its camera and its photos. */
function fromDevice(): void {
  if (android && !props.capture && takesMedia(props.accept) && explorerAvailable()) void fromExplorer();
  else device.value?.click();
}

function choose(option: FilePickerOption): void {
  sheetOpen.value = false;
  if (option.kind === 'camera') camera.value?.click();
  else if (option.kind === 'photos') photos.value?.click();
  else if (option.kind === 'device') fromDevice();
  else {
    shownSource.value = option.source;
    sourceOpen.value = true;
  }
}

function fromSource(files: File[]): void {
  sourceOpen.value = false;
  deliver(files);
}

/** Where the file comes from: the sheet, or straight the only place there is. */
function open(): void {
  if (props.disabled) return;
  opener = focusedElement();
  const [first, ...more] = options.value;
  if (more.length) sheetOpen.value = true;
  else choose(first);
}

defineExpose({ open });
</script>

<template>
  <div class="file-picker">
    <input
      ref="device"
      type="file"
      hidden
      tabindex="-1"
      aria-hidden="true"
      :accept="accept"
      :multiple="multiple"
      :capture="capture"
      :disabled="disabled"
      :data-testid="testid"
      @change="take"
    >
    <input
      ref="camera"
      type="file"
      hidden
      tabindex="-1"
      aria-hidden="true"
      accept="image/*"
      capture="environment"
      :data-testid="tid('camera')"
      @change="take"
    >
    <input
      ref="photos"
      type="file"
      hidden
      tabindex="-1"
      aria-hidden="true"
      accept="image/*"
      :multiple="multiple"
      :data-testid="tid('photos')"
      @change="take"
    >
    <FilePickerSheet
      v-model:open="sheetOpen"
      :title="title"
      :options="options"
      :testid="testid"
      @choose="choose"
    />
    <!-- Its own box: what comes and goes never sits right before a presented modal, which Ionic moves away. -->
    <div class="file-picker__source">
      <component
        :is="shownSource.window"
        v-if="shownSource"
        v-model:open="sourceOpen"
        :accept="accept"
        :multiple="multiple"
        @files="fromSource"
      />
    </div>
  </div>
</template>

<style scoped>
.file-picker,
.file-picker__source {
  display: contents;
}
</style>
