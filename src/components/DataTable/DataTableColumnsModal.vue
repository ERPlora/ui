<script setup lang="ts" generic="T extends object">
// The column chooser, in every size: «Automatic», which drops the person's choices, a preview of the first row with
// the columns in the table, and every column but the first, checked when it goes in the table and unchecked when it
// waits for the row to open. Each pick applies at once.
import { IonButton, IonCheckbox, IonIcon, IonItem, IonList, IonModal, IonNote } from '@ionic/vue';
import { computed, useId } from 'vue';

import type { ColumnPlacement } from './columnFit';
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
    labels?: Partial<DataTableLabels>;
    testid?: string;
  }>(),
  { previewRow: undefined, labels: undefined, testid: undefined },
);

const emit = defineEmits<{ place: [key: string, placement: ColumnPlacement]; automatic: []; close: [] }>();
defineSlots<Record<string, DataTableCellSlot<T> | undefined>>();

const { ICONS, icon, label, tid } = usePartChrome(props);
const titleId = useId();
const movable = computed(() => props.columns.slice(1));
const inTable = computed(() => new Set(props.shown.map((column) => column.key)));

function onPick(column: DataTableColumn<T>, event: CustomEvent<{ checked: boolean }>): void {
  emit('place', column.key, event.detail.checked ? 'table' : 'row');
}
</script>

<template>
  <ion-modal
    :is-open="open"
    class="data-table__columns-modal"
    :aria-labelledby="titleId"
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
      <ion-button
        :fill="automatic ? 'solid' : 'outline'"
        :aria-pressed="String(automatic)"
        :data-testid="tid('columns-automatic')"
        @click="emit('automatic')"
      >
        <ion-icon
          slot="start"
          :icon="icon(ICONS.automatic)"
          aria-hidden="true"
        />{{ label('columnsAutomatic') }}
      </ion-button>
      <h3>{{ label('columnsPreview') }}</h3>
      <table
        v-if="previewRow"
        class="data-table__preview"
      >
        <thead>
          <tr>
            <th
              v-for="column in shown"
              :key="column.key"
              scope="col"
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
      <ion-list :aria-label="label('columns')">
        <ion-item
          v-for="column in movable"
          :key="column.key"
        >
          <ion-checkbox
            :checked="inTable.has(column.key)"
            justify="start"
            label-placement="end"
            :data-testid="tid(`column-${column.key}`)"
            @ion-change="onPick(column, $event)"
          >
            {{ column.label }}
          </ion-checkbox>
          <ion-note slot="end">
            {{ inTable.has(column.key) ? label('columnInTable') : label('columnUnderRow') }}
          </ion-note>
        </ion-item>
      </ion-list>
    </div>
  </ion-modal>
</template>

<style scoped>
.data-table__columns { display: grid; gap: 0.75rem; padding: 1rem; overflow: auto; }
.data-table__columns-head { display: flex; align-items: center; justify-content: space-between; }
.data-table__columns-head h2 { margin: 0; font-size: 1.125rem; }
.data-table__columns h3 { margin: 0; font-size: 0.875rem; }
.data-table__preview { width: 100%; table-layout: fixed; border-collapse: collapse; }
.data-table__target { min-width: 44px; min-height: 44px; }
</style>
