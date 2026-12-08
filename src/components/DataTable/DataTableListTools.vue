<script setup lang="ts">
// The list tools of a table's toolbar: «Download» (Excel, PDF or CSV of the whole list, written by the project's
// `exportList`), «Import» (a CSV or Excel file handed to the page) and the project's pieces. Each is an icon-only button;
// on a phone with more than one, they fold into one «List actions» menu.
import { IonButton, IonIcon, IonSpinner } from '@ionic/vue';
import { computed, ref, useTemplateRef } from 'vue';

import { ApiError } from '../../sdk/errors';
import { vNativeAria } from '../../shell/native-aria';
import { toastError } from '../../shell/toast';
import DataTableToolsMenu from './DataTableToolsMenu.vue';
import { type DataTableExportFormat, type DataTableListTools, type DataTableToolProps, exportRequest } from './listTools';
import type { DataTableLabels } from './types';
import { usePartChrome } from './usePartChrome';

const props = withDefaults(
  defineProps<
    DataTableListTools & {
      /** One «List actions» button in place of the tools (a phone, or a row with no room for each). */
      folded: boolean;
      labels?: Partial<DataTableLabels>;
      testid?: string;
    }
  >(),
  {
    listQuery: undefined,
    exportList: undefined,
    labels: undefined,
    testid: undefined,
  },
);

const emit = defineEmits<{ import: [file: File] }>();

const { ICONS, icon, label, tid } = usePartChrome(props);
const file = useTemplateRef<HTMLInputElement>('file');
const menuOpen = ref(false);
const anchor = ref<Event>();
/** A file is being made. */
const busy = ref(false);
const downloads = computed(() => !!props.listQuery && !!props.exportList);
const toolProps = computed<DataTableToolProps | undefined>(() =>
  props.listQuery
    ? { listQuery: props.listQuery, title: props.title, filterColumns: props.filterColumns, filters: props.filters }
    : undefined,
);

function openMenu(event: Event): void {
  anchor.value = event;
  menuOpen.value = true;
}

async function download(format: DataTableExportFormat): Promise<void> {
  if (busy.value || !props.listQuery || !props.exportList) return;
  busy.value = true;
  try {
    await props.exportList(exportRequest(props.listQuery, format, props));
  } catch (error) {
    toastError(error instanceof ApiError && error.message ? error.message : label('downloadFailed'));
  } finally {
    busy.value = false;
  }
}

const pickFile = (): void => file.value?.click();

function picked(): void {
  const chosen = file.value?.files?.[0];
  if (chosen) emit('import', chosen);
  // The same file can be picked again, once fixed.
  if (file.value) file.value.value = '';
}
</script>

<template>
  <div class="data-table__list-tools">
    <template v-if="!folded">
      <ion-button
        v-if="downloads"
        v-native-aria="{ 'aria-expanded': String(menuOpen) }"
        size="small"
        fill="outline"
        aria-haspopup="true"
        :disabled="busy"
        :aria-label="busy ? label('downloading') : label('download')"
        :title="label('download')"
        :data-testid="tid('download')"
        @click="openMenu"
      >
        <ion-spinner
          v-if="busy"
          slot="icon-only"
          name="dots"
        />
        <ion-icon
          v-else
          slot="icon-only"
          :icon="icon(ICONS.download)"
          aria-hidden="true"
        />
      </ion-button>
      <ion-button
        v-if="importable"
        size="small"
        fill="outline"
        :disabled="importing"
        :aria-label="importing ? label('importing') : label('import')"
        :title="label('import')"
        :data-testid="tid('import')"
        @click="pickFile"
      >
        <ion-spinner
          v-if="importing"
          slot="icon-only"
          name="dots"
        />
        <ion-icon
          v-else
          slot="icon-only"
          :icon="icon(ICONS.import)"
          aria-hidden="true"
        />
      </ion-button>
      <component
        :is="piece"
        v-for="(piece, index) in pieces"
        :key="index"
        v-bind="toolProps"
      />
    </template>
    <ion-button
      v-else
      v-native-aria="{ 'aria-expanded': String(menuOpen) }"
      size="small"
      fill="outline"
      aria-haspopup="true"
      :aria-label="label('listActions')"
      :title="label('listActions')"
      :data-testid="tid('list-actions')"
      @click="openMenu"
    >
      <ion-spinner
        v-if="busy || importing"
        slot="icon-only"
        name="dots"
      />
      <ion-icon
        v-else
        slot="icon-only"
        :icon="icon(ICONS.more)"
        aria-hidden="true"
      />
    </ion-button>
    <input
      v-if="importable"
      ref="file"
      type="file"
      accept=".csv,.xlsx"
      hidden
      :data-testid="tid('import-file')"
      @change="picked"
    >
    <DataTableToolsMenu
      :open="menuOpen"
      :event="anchor"
      :downloads="downloads"
      :folded="folded"
      :busy="busy"
      :importable="importable"
      :importing="importing"
      :pieces="pieces"
      :tool-props="toolProps"
      :labels="labels"
      :testid="testid"
      @pick="download"
      @import="pickFile"
      @close="menuOpen = false"
    />
  </div>
</template>

<style scoped>
.data-table__list-tools { display: flex; align-items: center; gap: 0.5rem; }
/* Every tool, the project's pieces too, is a 44px square tool button like the funnel and the column chooser. */
.data-table__list-tools :deep(ion-button) { --padding-start: 0; --padding-end: 0; --border-radius: 10px; width: 44px; height: 44px; margin: 0; }
.data-table__list-tools ion-spinner { width: 18px; height: 18px; }
</style>
