<script setup lang="ts" generic="T extends object">
// The column chooser, in every size: «Automatic», which drops the person's choices, a preview of the first row with
// the columns in the table, and every column but the first, checked when it goes in the table and unchecked when it
// waits for the row to open. Each pick applies at once.
import { IonButton, IonCheckbox, IonIcon, IonItem, IonList, IonModal, IonNote } from '@ionic/vue';
import { computed, useId } from 'vue';

import type { ColumnPlacement } from './columnFit';
import { usePhoneWidth } from './useMediaQuery';
import DataTableCell from './DataTableCell.vue';
import type { DataTableCellSlot } from './props';
import type { DataTableColumn, DataTableLabels } from './types';
import { usePartChrome } from './usePartChrome';

const props = withDefaults(
  defineProps<{
    open: boolean;
    /** Every column, the identity first. */
    columns: DataTableColumn<T>[];
    /** The columns in the table now, the identity first. */
    shown: DataTableColumn<T>[];
    /** No column is placed by the person. */
    automatic: boolean;
    /** The row the preview paints. */
    previewRow?: T;
    /** Where the person put each column (`v-model:columnChoice`): one put in the table may not fit on this screen. */
    choice?: Readonly<Record<string, ColumnPlacement>>;
    labels?: Partial<DataTableLabels>;
    testid?: string;
  }>(),
  { previewRow: undefined, choice: () => ({}), labels: undefined, testid: undefined },
);

const emit = defineEmits<{ place: [key: string, placement: ColumnPlacement]; automatic: []; close: [] }>();
defineSlots<Record<string, DataTableCellSlot<T> | undefined>>();

const { ICONS, icon, label, tid } = usePartChrome(props);
const titleId = useId();
const movable = computed(() => props.columns.slice(1));
const inTable = computed(() => new Set(props.shown.map((column) => column.key)));
const isMobile = usePhoneWidth();

/** Checked while it goes in the table or the person put it there; a column put there that does not fit says so. */
const putInTable = (column: DataTableColumn<T>): boolean => inTable.value.has(column.key) || props.choice[column.key] === 'table';
function noteOf(column: DataTableColumn<T>): string {
  if (inTable.value.has(column.key)) return label('columnInTable');
  return label(props.choice[column.key] === 'table' ? 'columnDoesNotFit' : 'columnUnderRow');
}

function onPick(column: DataTableColumn<T>, event: CustomEvent<{ checked: boolean }>): void {
  emit('place', column.key, event.detail.checked ? 'table' : 'row');
}
</script>

<template>
  <!-- A static class only: Vue writes a bound class over the ones Ionic keeps on its overlay, `overlay-hidden` while
       it is closed, and a closed chooser without it covers the page. -->
  <ion-modal
    :is-open="open"
    class="data-table__columns-modal"
    :aria-labelledby="titleId"
    :breakpoints="isMobile ? [0, 1] : undefined"
    :initial-breakpoint="isMobile ? 1 : undefined"
    :handle="isMobile"
    :data-testid="tid('columns-modal')"
    @did-dismiss="emit('close')"
  >
    <div class="data-table__columns">
      <header class="data-table__columns-head">
        <h2 :id="titleId">
          {{ label('columns') }}
        </h2>
        <ion-button
          fill="clear"
          class="data-table__target"
          :aria-label="label('close')"
          :title="label('close')"
          :data-testid="tid('columns-close')"
          @click="emit('close')"
        >
          <ion-icon
            slot="icon-only"
            :icon="icon(ICONS.clear)"
            aria-hidden="true"
          />
        </ion-button>
      </header>
      <div class="data-table__columns-body">
        <ion-item
          button
          :detail="false"
          lines="full"
          :class="['data-table__automatic', { 'data-table__automatic--active': automatic }]"
          :aria-pressed="String(automatic)"
          :data-testid="tid('columns-automatic')"
          @click="emit('automatic')"
        >
          <ion-icon
            slot="start"
            :icon="icon(ICONS.automatic)"
            aria-hidden="true"
          />{{ label('columnsAutomatic') }}
        </ion-item>
        <h3 class="data-table__preview-title">
          {{ label('columnsPreview') }}
        </h3>
        <div
          v-if="previewRow"
          class="data-table__preview-frame"
          role="region"
          tabindex="0"
          :aria-label="label('columnsPreview')"
        >
          <table class="data-table__preview">
            <caption class="data-table__sr-only">
              {{ label('columnsPreview') }}
            </caption>
            <thead>
              <tr>
                <th
                  v-for="column in shown"
                  :key="column.key"
                  scope="col"
                  :class="column.align ? `data-table__preview-cell--${column.align}` : undefined"
                >
                  {{ column.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <component
                  :is="index === 0 ? 'th' : 'td'"
                  v-for="(column, index) in shown"
                  :key="column.key"
                  :scope="index === 0 ? 'row' : undefined"
                  :data-column="column.key"
                  :class="column.align ? `data-table__preview-cell--${column.align}` : undefined"
                >
                  <DataTableCell
                    :column="column"
                    :row="previewRow"
                  >
                    <template
                      v-for="(_, name) in $slots"
                      :key="name"
                      #[name]="slotProps"
                    >
                      <slot
                        :name="name"
                        v-bind="slotProps"
                      />
                    </template>
                  </DataTableCell>
                </component>
              </tr>
            </tbody>
          </table>
        </div>
        <ion-list
          class="data-table__columns-list"
          :aria-label="label('columns')"
        >
          <ion-item
            v-for="column in movable"
            :key="column.key"
            lines="full"
          >
            <ion-checkbox
              :checked="putInTable(column)"
              justify="start"
              label-placement="end"
              :data-testid="tid(`column-${column.key}`)"
              @ion-change="onPick(column, $event)"
            >
              {{ column.label }}
            </ion-checkbox>
            <ion-note slot="end">
              {{ noteOf(column) }}
            </ion-note>
          </ion-item>
        </ion-list>
      </div>
    </div>
  </ion-modal>
</template>

<style scoped>
.data-table__columns-modal { --width: min(600px, calc(100% - 2rem)); --height: auto; --max-height: calc(100% - 2rem); --border-radius: var(--ep-radius-lg); --box-shadow: var(--ep-shadow-modal); }
.data-table__columns-modal::part(content) { display: flex; flex-direction: column; height: 100%; background: var(--background); color: var(--color); }
.data-table__columns { display: flex; flex: 1 1 auto; flex-direction: column; width: 100%; min-height: 0; background: var(--background); color: var(--color); }
.data-table__columns-head { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 60px; padding: 8px 8px 4px 20px; }
.data-table__columns-head h2 { margin: 0; font-size: 1.125rem; }
.data-table__columns-body { flex: 1; min-height: 0; overflow: auto; padding: 8px 20px 16px; }
.data-table__automatic { display: flex; width: 100%; min-height: 52px; margin: 0 0 12px; text-align: start; --border-radius: var(--ep-radius-sm); --padding-start: 0; --padding-end: 0; --inner-padding-start: 12px; --inner-padding-end: 12px; --color: var(--ep-primary-text); --background: transparent; }
.data-table__automatic ion-icon { margin-inline-end: 12px; color: var(--ep-primary-text); }
.data-table__automatic--active { background: var(--ep-primary-tint); --background: var(--ep-primary-tint); }
.data-table__preview-title { margin: 6px 0 8px; color: var(--ep-text-muted); font-size: 12px; }
.data-table__preview-frame { overflow-x: auto; overflow-y: hidden; container-type: inline-size; border: 1px solid var(--border-color); border-radius: var(--ep-radius-md); background: var(--background); }
.data-table__preview { width: max-content; min-width: 100%; border-collapse: separate; border-spacing: 0; }
.data-table__preview th, .data-table__preview td { height: 52px; padding: 6px 8px; text-align: start; vertical-align: middle; white-space: nowrap; }
/* As in the list, whose cells these are (`data-column`): a text longer than a column grows, a description or a message,
   ends in «…». */
.data-table__preview :deep(.data-table__text) { max-width: 20rem; }
.data-table__preview thead th { height: 40px; border-bottom: 1px solid var(--border-color); background: var(--ep-surface-muted); color: var(--ep-text-muted); font-size: 11px; }
.data-table__preview-cell--right { text-align: right; font-variant-numeric: tabular-nums; }
.data-table__preview-cell--right :deep(.data-table__cell-content) { justify-content: flex-end; }
/* The name wraps between its words, and on a phone leaves the next column room to show that the preview goes on, but never
   less than its longest word or document number: the preview scrolls sideways, so none of them breaks inside. */
.data-table__preview tbody th { white-space: normal; }
.data-table__preview tbody th :deep(.data-table__cell-content) { min-width: min-content; max-width: min(20rem, 50cqi); }
.data-table__preview tbody th :deep(.data-table__text) { overflow: visible; text-overflow: clip; white-space: normal; font-weight: 650; }
.data-table__preview tbody th :deep(.ep-text-whole) { display: inline-block; white-space: nowrap; }
.data-table__preview :deep(.data-table__identity) { gap: 4px; }
.data-table__preview :deep(.data-table__identity-icon) { width: 32px; height: 32px; font-size: 18px; }
/* The list measures the width of its name column, so its identity lets the name's lines shrink to nothing; here that
   would leave the name's box narrower than its longest word. */
.data-table__preview tbody th :deep(.data-table__identity-text > *) { min-width: auto; }
.data-table__columns-list { padding: 12px 0 0; background: transparent; }
.data-table__columns-list ion-item { --background: transparent; --min-height: 56px; }
.data-table__columns-list ion-checkbox { flex: 1; min-height: 44px; }
.data-table__columns-list ion-note { max-width: 46%; text-align: right; font-size: 11px; }
.data-table__target { min-width: 44px; min-height: 44px; }
.data-table__sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
@media (max-width: 640px) {
  .data-table__columns-modal { --width: 100%; --height: 100%; --max-height: 100%; --border-radius: var(--ep-radius-lg) var(--ep-radius-lg) 0 0; }
}
</style>
