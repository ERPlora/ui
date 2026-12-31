<script setup lang="ts" generic="T extends object">
// What one column paints for one row, in its cell of the table or under the opened row (`detail`): the column's
// switch, then its identity, its own slot, its labels or its text, and the switch's note. The row wraps it in its cell.
import { computed } from 'vue';

import { formatDateTime } from '../format/dateTime';
import { useComponentLocale } from '../locale';
import TextWithCodes from '../TextWithCodes/TextWithCodes.vue';
import { hasToggle, toggleNote, toggleState } from './columnToggle';
import DataTableIdentity from './DataTableIdentity.vue';
import DataTableTags from './DataTableTags.vue';
import DataTableToggle from './DataTableToggle.vue';
import { cellText } from './model';
import type { DataTableCellSlot } from './props';
import type { DataTableColumn, DataTableToggleEvent } from './types';

const props = withDefaults(
  defineProps<{
    column: DataTableColumn<T>;
    row: T;
    /** Painted under the opened row: everything shows whole. */
    detail?: boolean;
    /** Something cut in the row that a touch unfolded. */
    unfolded?: boolean;
    /** Its column is narrower than its widest cell: a day goes short and the second figure of an amount leaves. */
    tight?: boolean;
  }>(),
  { detail: false, unfolded: false, tight: false },
);

const emit = defineEmits<{
  toggle: [payload: DataTableToggleEvent<T>];
  textPointerdown: [event: PointerEvent];
  textClick: [event: MouseEvent];
}>();
defineSlots<Record<string, DataTableCellSlot<T> | undefined>>();

const locale = useComponentLocale();
const value = computed(() => (props.row as Record<string, unknown>)[props.column.key]);
const text = computed(() => cellText(props.column, props.row, locale.value));
const whole = computed(() => props.detail || props.unfolded);
const tags = computed(() => (props.column.cellType === 'tags' ? (props.column.tags?.(props.row) ?? []) : []));
const secondary = computed(() => (props.column.cellType === 'amount' ? props.column.secondary?.(props.row) : undefined));
/** The day in figures, only where the long one does not fit. */
const shortDay = computed(() =>
  props.column.cellType === 'date' && props.tight && !whole.value ? formatDateTime(value.value as string | null, locale.value, { only: 'shortDay' }) : '',
);
const title = computed(() => [text.value, secondary.value].filter(Boolean).join(' · ') || undefined);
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
      :icon="column.identity.icon?.(row)"
      :person="column.identity.person"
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
    <DataTableTags
      v-else-if="tags.length"
      :tags="tags"
      :whole="whole"
      :title="title"
      @pointerdown="emit('textPointerdown', $event)"
      @click="emit('textClick', $event)"
    />
    <span
      v-else-if="!hasToggle(column.toggle, row)"
      :class="['data-table__text', { 'data-table__text--unfolded': whole }]"
      :title="title"
      @pointerdown="emit('textPointerdown', $event)"
      @click="emit('textClick', $event)"
    ><template v-if="shortDay"><span class="data-table__gave-way">{{ text }}</span><span
      class="data-table__short"
      aria-hidden="true"
    >{{ shortDay }}</span></template><template v-else-if="secondary"><span class="data-table__figure">{{ text }}</span><span
      :class="['data-table__secondary', { 'data-table__gave-way': tight && !whole }]"
    >{{ secondary }}</span></template><TextWithCodes
      v-else
      :text="text"
    /></span>
    <span
      v-if="note"
      :class="['data-table__cell-note', `data-table__cell-note--${note.tone}`]"
    >{{ note.text }}</span>
  </div>
</template>

<style scoped>
.data-table__cell-content { display: flex; align-items: center; justify-content: var(--data-table-justify, flex-start); flex-wrap: wrap; gap: 0.375rem; min-width: 0; }
.data-table__cell-content > :deep(*) { min-width: 0; }
.data-table__cell-content > .data-table__text, .data-table__cell-content > .data-table__tags, .data-table__cell-content > .data-table__identity { flex: 1 1 0; min-width: 0; }
.data-table__cell-content :deep(.status-pill .status-pill__label) { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: break-word; }
/* While the table measures, its box carries `data-measuring` and the content is laid out whole. */
[data-measuring] .data-table__cell-content { width: max-content; flex-wrap: nowrap; }
[data-measuring] .data-table__cell-content :deep(.ep-text-whole) { display: inline; }
[data-measuring] .data-table__cell-note { display: none; }
[data-measuring] .data-table__short { display: none; }
/* What gave way leaves the screen alone: a screen reader still reads it, and the measure above still counts it. */
.data-table__cell-content :deep(.data-table__gave-way) { position: absolute; inset-inline-start: 0; clip-path: inset(50%); }
[data-measuring] .data-table__cell-content :deep(.data-table__gave-way) { position: static; clip-path: none; }
.data-table__text { position: relative; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Only a text that wraps gives a code its own box: the «…» would take it away entire. */
.data-table__text :deep(.ep-text-whole) { display: inline; }
.data-table__text--unfolded { white-space: normal; }
.data-table__text--unfolded :deep(.ep-text-whole) { display: inline-block; }
.data-table__secondary { display: block; color: var(--ep-text-muted); font-size: 12px; line-height: 1.35; }
.data-table__cell-note { flex: 1 0 100%; color: var(--ep-text-muted); font-size: 12px; line-height: 1.35; white-space: normal; }
.data-table__cell-note--danger { color: var(--ep-danger-text, var(--ion-color-danger)); }
</style>
