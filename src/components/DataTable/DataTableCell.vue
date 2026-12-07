<script setup lang="ts" generic="T extends object">
// What one column paints for one row, in its cell of the table or under the opened row (`detail`): the column's
// switch, then its identity, its own slot or its text, and the switch's note. The row wraps it in its cell.
import { computed } from 'vue';

import { hasToggle, toggleNote, toggleState } from './columnToggle';
import DataTableIdentity from './DataTableIdentity.vue';
import DataTableToggle from './DataTableToggle.vue';
import { cellText } from './model';
import type { DataTableCellSlot } from './props';
import type { DataTableColumn, DataTableToggleEvent } from './types';

const props = withDefaults(
  defineProps<{
    column: DataTableColumn<T>;
    row: T;
    /** Painted under the opened row: a text shows whole. */
    detail?: boolean;
    /** A text cut in the row that a touch unfolded. */
    unfolded?: boolean;
  }>(),
  { detail: false, unfolded: false },
);

const emit = defineEmits<{
  toggle: [payload: DataTableToggleEvent<T>];
  textPointerdown: [event: PointerEvent];
  textClick: [event: MouseEvent];
}>();
defineSlots<Record<string, DataTableCellSlot<T> | undefined>>();

const text = computed(() => cellText(props.column, props.row));
const value = computed(() => (props.row as Record<string, unknown>)[props.column.key]);
const note = computed(() => toggleNote(props.column.toggle, props.row));
</script>

<template>
  <div class="data-table__cell-content">
    <DataTableToggle
      v-if="hasToggle(column.toggle, row)"
      v-bind="toggleState(column.toggle, row)"
      @change="emit('toggle', { column: column.key, row, checked: $event })"
    />
    <DataTableIdentity
      v-if="column.identity"
      :title="text"
      :icon="column.identity.icon(row)"
      :image="column.identity.image?.(row) ?? undefined"
      :subtitle="column.identity.subtitle?.(row)"
      :testid="column.identity.testid"
    />
    <slot
      v-else-if="column.cell"
      :name="column.cell"
      :row="row"
      :value="value"
      :column="column"
      :detail="detail"
    />
    <span
      v-else-if="!hasToggle(column.toggle, row)"
      :class="['data-table__text', { 'data-table__text--unfolded': detail || unfolded }]"
      :title="text || undefined"
      @pointerdown="emit('textPointerdown', $event)"
      @click="emit('textClick', $event)"
    >{{ text }}</span>
    <span
      v-if="note"
      :class="['data-table__cell-note', `data-table__cell-note--${note.tone}`]"
    >{{ note.text }}</span>
  </div>
</template>

<style scoped>
.data-table__cell-content { display: flex; align-items: center; justify-content: var(--data-table-justify, flex-start); flex-wrap: wrap; gap: 0.375rem; min-width: 0; }
.data-table__cell-content > :deep(*) { min-width: 0; }
.data-table__cell-content > .data-table__text, .data-table__cell-content > .data-table__identity { flex: 1 1 0; min-width: 0; }
.data-table__cell-content :deep(.status-pill .status-pill__label) { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: break-word; }
/* While the table measures, its box carries `data-measuring` and the content is laid out whole. */
[data-measuring] .data-table__cell-content { width: max-content; flex-wrap: nowrap; }
[data-measuring] .data-table__cell-note { display: none; }
.data-table__text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.data-table__text--unfolded { white-space: normal; overflow-wrap: anywhere; }
.data-table__cell-note { flex: 1 0 100%; color: var(--ep-text-muted); font-size: 12px; line-height: 1.35; white-space: normal; overflow-wrap: anywhere; }
.data-table__cell-note--danger { color: var(--ep-danger-text, var(--ion-color-danger)); }
</style>
