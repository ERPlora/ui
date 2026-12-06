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
    </td>
  </tr>
</template>

<style scoped>
.data-table__fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 0.75rem 1rem; margin: 0; }
.data-table__field { min-width: 0; }
.data-table__field dd { margin: 0; }
</style>
