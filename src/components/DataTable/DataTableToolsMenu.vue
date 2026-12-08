<script setup lang="ts">
// The menu of the toolbar's list tools: beside «Download», its three formats; folded on a phone, also «Import» and the
// project's pieces, each a row with its icon and its text. A row that opens something else (the file picker, a piece's
// screen) runs once the menu has gone, so what it opens gets the keyboard.
import { IonContent, IonIcon, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { type Component, provide } from 'vue';

import type { DataTableExportFormat, DataTableToolProps } from './listTools';
import { TABLE_TOOL_MENU_KEY } from './tableToolMenu';
import type { DataTableLabelKey, DataTableLabels } from './types';
import { usePartChrome } from './usePartChrome';

const props = withDefaults(
  defineProps<{
    open: boolean;
    /** The tap that opened it: Ionic places the menu beside it. */
    event?: Event;
    /** The three formats of «Download». */
    downloads: boolean;
    /** On a phone, in place of the tools: «Import» and the pieces too. */
    folded: boolean;
    /** A file is being made: no format can be picked. */
    busy: boolean;
    importable: boolean;
    importing: boolean;
    pieces: readonly Component[];
    /** What each piece is mounted with; none without a list query, which has no pieces. */
    toolProps?: DataTableToolProps;
    labels?: Partial<DataTableLabels>;
    testid?: string;
  }>(),
  { event: undefined, toolProps: undefined, labels: undefined, testid: undefined },
);

const emit = defineEmits<{
  pick: [format: DataTableExportFormat];
  import: [];
  /** The menu is to close (a row was picked) or Ionic began closing it (a tap outside, Escape). */
  close: [];
}>();

const { ICONS, icon, label, tid } = usePartChrome(props);
const FORMATS: { format: DataTableExportFormat; icon: string; name: DataTableLabelKey }[] = [
  { format: 'xlsx', icon: ICONS.excel, name: 'formatXlsx' },
  { format: 'pdf', icon: ICONS.pdf, name: 'formatPdf' },
  { format: 'csv', icon: ICONS.csv, name: 'formatCsv' },
];
const formatText = (name: DataTableLabelKey): string => (props.folded ? label('downloadAs', { format: label(name) }) : label(name));

let afterClose: (() => void) | undefined;
function closeThen(action: () => void): void {
  afterClose = action;
  emit('close');
}
// The state follows the start of a closing: a menu opened again while this one plays its way out is a new one that its
// end must not close.
function onDismissed(): void {
  const action = afterClose;
  afterClose = undefined;
  action?.();
}
provide(TABLE_TOOL_MENU_KEY, { closeThen });

function pick(format: DataTableExportFormat): void {
  if (props.busy) return;
  emit('pick', format);
  emit('close');
}
function pickImport(): void {
  if (!props.importing) closeThen(() => emit('import'));
}
</script>

<template>
  <ion-popover
    class="data-table__tools-menu"
    :is-open="open"
    :event="event"
    @will-dismiss="emit('close')"
    @did-dismiss="onDismissed"
  >
    <ion-content>
      <ion-list lines="none">
        <template v-if="downloads">
          <ion-item
            v-for="each in FORMATS"
            :key="each.format"
            :button="true"
            :detail="false"
            :disabled="busy"
            :data-testid="tid(`download-${each.format}`)"
            @click="pick(each.format)"
          >
            <ion-icon
              slot="start"
              :icon="icon(each.icon)"
              aria-hidden="true"
            />
            <ion-label>{{ formatText(each.name) }}</ion-label>
          </ion-item>
        </template>
        <template v-if="folded">
          <ion-item
            v-if="importable"
            :button="true"
            :detail="false"
            :disabled="importing"
            :data-testid="tid('import')"
            @click="pickImport"
          >
            <ion-icon
              slot="start"
              :icon="icon(ICONS.import)"
              aria-hidden="true"
            />
            <ion-label>{{ label('import') }}</ion-label>
          </ion-item>
          <component
            :is="piece"
            v-for="(piece, index) in pieces"
            :key="index"
            v-bind="toolProps"
          />
        </template>
      </ion-list>
    </ion-content>
  </ion-popover>
</template>
