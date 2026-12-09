<script setup lang="ts" generic="T extends object">
// The row opened under its record: one cell across the table with a label and its value for each column that did
// not fit (or that the person put there), each one whole.
import { computed } from 'vue';

import DataTableCell from './DataTableCell.vue';
import type { DataTableCellSlot } from './props';
import type { DataTableColumn, DataTableLabels, DataTableToggleEvent } from './types';
import { usePartChrome } from './usePartChrome';

const props = withDefaults(
  defineProps<{
    row: T;
    rowId: string;
    /** The columns under the row, in their order. */
    hidden: DataTableColumn<T>[];
    /** The cells of a row of the table, which this one spans. */
    span: number;
    /** What the row's arrow controls. */
    id: string;
    /** The row's name. */
    title: string;
    labels?: Partial<DataTableLabels>;
    testid?: string;
  }>(),
  { labels: undefined, testid: undefined },
);

const emit = defineEmits<{ toggle: [payload: DataTableToggleEvent<T>] }>();
defineSlots<Record<string, DataTableCellSlot<T> | undefined>>();

const { label } = usePartChrome(props);
const name = computed(() => (props.title ? label('rowAction', { action: label('hiddenFields'), name: props.title }) : label('hiddenFields')));
</script>

<template>
  <tr
    :id="id"
    class="data-table__child"
    :data-testid="testid ? `${testid}-row-detail` : undefined"
    :data-id="testid ? rowId : undefined"
  >
    <td
      :colspan="span"
      class="data-table__child-cell"
    >
      <div class="data-table__child-card">
        <dl
          class="data-table__fields"
          :aria-label="name"
        >
          <div
            v-for="column in hidden"
            :key="column.key"
            class="data-table__field"
            :data-field="column.key"
          >
            <dt>{{ column.label }}</dt>
            <dd>
              <DataTableCell
                :column="column"
                :row="row"
                detail
                @toggle="emit('toggle', $event)"
              >
                <template
                  v-for="(_, slotName) in $slots"
                  :key="slotName"
                  #[slotName]="slotProps"
                >
                  <slot
                    :name="slotName"
                    v-bind="slotProps"
                  />
                </template>
              </DataTableCell>
            </dd>
          </div>
        </dl>
      </div>
    </td>
  </tr>
</template>

<style scoped>
.data-table__child-cell { padding: 6px 8px; background: var(--ion-background-color); }
.data-table__child-card { padding: 12px; border: 1px solid var(--border-color); border-radius: var(--ep-radius-lg); background: var(--background); container-type: inline-size; }
.data-table__fields { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 6px; column-gap: 16px; margin: 0; }
.data-table__field { min-width: 0; display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 6px 0; }
.data-table__field dt { color: var(--ep-text-muted); font-size: 11px; font-weight: 650; }
.data-table__field dd { min-width: 0; margin: 0; color: var(--color); font-size: 13px; text-align: right; --data-table-justify: flex-end; overflow-wrap: break-word; font-variant-numeric: tabular-nums; }
@container (min-width: 600px) {
  .data-table__fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (min-width: 1000px) {
  .data-table__fields { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>
