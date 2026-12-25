<script setup lang="ts" generic="T extends object">
// The records as a real table: the columns that fit, each as wide as the table measured for its content (its
// minimum until then) and the first one with whatever the others leave; a sticky head with «select all», a sort button per sortable column, «+N» for the columns under the
// rows and the actions; then a row per record and, under the opened one, its child row. The table keeps what is
// sorted, selected and opened; this paints it and hands every pick over.
import { IonButton, IonCheckbox, IonIcon } from '@ionic/vue';
import { useId } from 'vue';

import { cellMinWidth } from './cellTypes';
import DataTableChildRow from './DataTableChildRow.vue';
import DataTableRow from './DataTableRow.vue';
import type { DataTableCellSlot } from './props';
import type { DataTableActionCell, DataTableColumn, DataTableLabels } from './types';
import { EXPAND_CELL_PX } from './useColumnFit';
import type { ColumnSort } from './useColumnSort';
import type { DataRowEmits } from './useDataRow';
import { usePartChrome } from './usePartChrome';

const props = withDefaults(
  defineProps<{
    /** The rows on screen. */
    visible: readonly T[];
    /** Every record the table holds. */
    rows: T[];
    /** The columns in the table, the identity first. */
    shown: DataTableColumn<T>[];
    /** The columns under the rows. */
    hidden: DataTableColumn<T>[];
    sorting: Pick<ColumnSort<T>, 'isSortable' | 'isSorted' | 'caretIcon' | 'ariaSort'>;
    keyOf: (row: T) => string;
    rowId: (row: T, index: number) => string;
    /** The row's name (its first column's text). */
    titleOf: (row: T) => string;
    /** The buttons and the «⋮» of a row. */
    rowActions: (row: T) => DataTableActionCell<T>;
    /** The key of the opened row. */
    expanded: string | null;
    /** The key of the row the page shows beside the list. */
    current?: string | null;
    selectable?: boolean;
    /** Every row on screen is selected. */
    allSelected?: boolean;
    selection?: ReadonlySet<string>;
    hasActions?: boolean;
    /** The width of the row actions cell. */
    actionsPx?: number;
    /** The width of each column in the table but the first, by key, once measured. */
    widths?: Readonly<Record<string, number>>;
    /** The keys of the columns narrower than their widest cell. */
    tight?: ReadonlySet<string>;
    rowClickable?: boolean;
    /** «+N» opens the column chooser. */
    columnPicker?: boolean;
    /** What the table lists, for assistive tech. */
    caption?: string;
    labels?: Partial<DataTableLabels>;
    testid?: string;
  }>(),
  {
    current: null,
    selectable: false,
    allSelected: false,
    selection: () => new Set<string>(),
    hasActions: false,
    actionsPx: 0,
    widths: () => ({}),
    tight: () => new Set<string>(),
    rowClickable: false,
    columnPicker: false,
    caption: '',
    labels: undefined,
    testid: undefined,
  },
);

const emit = defineEmits<
  DataRowEmits<T> & { selectAll: []; sort: [column: DataTableColumn<T>]; expand: [key: string]; columns: [] }
>();
defineSlots<{ 'row-actions'?: (props: { row: T }) => unknown } & Record<string, DataTableCellSlot<T> | undefined>>();

const { ICONS, icon, label, tid } = usePartChrome(props);
const { isSortable, isSorted, caretIcon, ariaSort } = props.sorting;
const idBase = useId();
const childId = (row: T, index: number): string => `${idBase}-${props.rowId(row, index)}-detail`;
/** The cells of a row, which the child row spans. */
const span = (): number =>
  Number(props.selectable) + props.shown.length + Number(props.hidden.length > 0) + Number(props.hasActions);
const alignClass = (column: DataTableColumn<T>) => (column.align ? `data-table__cell--${column.align}` : undefined);
const isOpen = (row: T, index: number): boolean => props.hidden.length > 0 && props.expanded === props.rowId(row, index);
const colWidth = (column: DataTableColumn<T>): string => {
  const px = props.widths[column.key];
  return px === undefined ? cellMinWidth(column, false) : `${px}px`;
};
</script>

<template>
  <div class="data-table__scroll">
    <table class="data-table__table">
      <caption class="data-table__sr-only">
        {{ caption }}
      </caption>
      <colgroup>
        <col
          v-if="selectable"
          :style="{ width: `${EXPAND_CELL_PX}px` }"
        >
        <col
          v-for="(column, index) in shown"
          :key="column.key"
          :style="index === 0 ? undefined : { width: colWidth(column) }"
        >
        <col
          v-if="hidden.length"
          :style="{ width: `${EXPAND_CELL_PX}px` }"
        >
        <col
          v-if="hasActions"
          :style="{ width: `${actionsPx}px` }"
        >
      </colgroup>
      <thead>
        <tr class="data-table__head">
          <th
            v-if="selectable"
            scope="col"
            class="data-table__select-cell"
          >
            <ion-checkbox
              :checked="allSelected"
              :aria-label="label('selectAll')"
              @ion-change="emit('selectAll')"
            />
          </th>
          <th
            v-for="(column, index) in shown"
            :key="column.key"
            scope="col"
            :data-column="column.key"
            :aria-sort="ariaSort(column)"
            :class="['data-table__cell', 'data-table__cell--header', alignClass(column), { 'data-table__cell--identity': index === 0 }]"
          >
            <button
              v-if="isSortable(column)"
              type="button"
              class="data-table__sort"
              @click="emit('sort', column)"
            >
              <span
                class="data-table__label"
                :title="column.label || undefined"
              >{{ column.label }}</span>
              <!-- A new icon per arrow: `ion-icon` misses a change of `icon` that comes while it mounts, as the address's
                   order does, and would keep the first drawing. -->
              <span :class="['data-table__caret', { 'data-table__caret--active': isSorted(column) }]"><ion-icon
                :key="caretIcon(column)"
                :icon="icon(caretIcon(column))"
                aria-hidden="true"
              /></span>
            </button>
            <span
              v-else
              class="data-table__label"
              :title="column.label || undefined"
            >{{ column.label }}</span>
          </th>
          <th
            v-if="hidden.length"
            scope="col"
            class="data-table__cell data-table__cell--header data-table__cell--expand"
          >
            <ion-button
              v-if="columnPicker"
              fill="clear"
              size="small"
              class="data-table__more-columns data-table__target"
              :aria-label="label('moreColumnsOpen', { n: hidden.length })"
              :title="label('moreColumns', { n: hidden.length })"
              :data-testid="tid('more-columns')"
              @click="emit('columns')"
            >
              <ion-icon
                slot="start"
                :icon="icon(ICONS.columns)"
                aria-hidden="true"
              />+{{ hidden.length }}
            </ion-button>
            <template v-else>
              <span
                class="data-table__more-columns-value"
                aria-hidden="true"
              ><ion-icon
                :icon="icon(ICONS.columns)"
                aria-hidden="true"
              />+{{ hidden.length }}</span>
              <span class="data-table__sr-only">{{ label('moreColumns', { n: hidden.length }) }}</span>
            </template>
          </th>
          <th
            v-if="hasActions"
            scope="col"
            class="data-table__cell data-table__cell--header data-table__cell--actions"
          >
            <span class="data-table__sr-only">{{ label('actions') }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <template
          v-for="(row, index) in visible"
          :key="rowId(row, index)"
        >
          <DataTableRow
            :row="row"
            :rows="rows"
            :row-id="rowId(row, index)"
            :shown="shown"
            :title="titleOf(row)"
            :expandable="hidden.length > 0"
            :expanded="isOpen(row, index)"
            :current="current != null && keyOf(row) === current"
            :child-id="childId(row, index)"
            :actions="rowActions(row)"
            :selectable="selectable"
            :selected="selection.has(keyOf(row))"
            :clickable="rowClickable"
            :has-actions="hasActions"
            :tight="tight"
            :select-label="label('selectRow')"
            :more-label="label('moreActions')"
            :labels="labels"
            :testid="testid"
            @open="emit('open', $event)"
            @select="emit('select', $event)"
            @action="emit('action', $event)"
            @menu="(event, menuRow) => emit('menu', event, menuRow)"
            @toggle="emit('toggle', $event)"
            @expand="emit('expand', $event)"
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
          </DataTableRow>
          <DataTableChildRow
            v-if="isOpen(row, index)"
            :id="childId(row, index)"
            :row="row"
            :row-id="rowId(row, index)"
            :hidden="hidden"
            :span="span()"
            :title="titleOf(row)"
            :labels="labels"
            :testid="testid"
            @toggle="emit('toggle', $event)"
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
          </DataTableChildRow>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./controls.css"></style>

<style scoped>
.data-table__scroll { overflow-x: hidden; }
.data-table__table { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; background: var(--background); font-size: 14px; }
.data-table__head > th { position: sticky; top: 0; z-index: 2; height: 48px; padding: 2px 0; border-bottom: 1px solid var(--border-color); background: var(--ep-surface-muted); color: var(--ep-text-muted); font-size: 11px; font-weight: 700; line-height: 1.25; text-align: start; vertical-align: middle; font-variant-numeric: tabular-nums; }
.data-table__head > .data-table__cell--expand, .data-table__head > .data-table__cell--actions { padding: 0; }
.data-table__head span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.data-table__head > th > span:not(.data-table__sr-only) { display: flex; align-items: center; justify-content: var(--data-table-justify, flex-start); min-height: 44px; padding: 0 8px; }
.data-table__head > .data-table__cell--identity > span, .data-table__head > .data-table__cell--identity > .data-table__sort { padding-inline: 4px; }
.data-table__caret { display: inline-flex; flex: none; font-size: 13px; opacity: 0.6; }
/* While the table measures, a header holds its whole label and its sort indicator. */
[data-measuring] .data-table__head > th > span:not(.data-table__sr-only), [data-measuring] .data-table__sort { width: max-content; }
.data-table__caret--active { opacity: 1; color: var(--primary); }
/* A label without room on one line breaks between words, its indicator beside it: no column is narrower than the
   label's widest word with the indicator (useColumnsWidth). */
.data-table__head .data-table__label { white-space: normal; }
.data-table__sort { display: flex; flex-wrap: nowrap; align-items: center; justify-content: var(--data-table-justify, flex-start); column-gap: 0.25rem; width: 100%; min-width: 0; min-height: 44px; overflow: hidden; padding: 0 8px; border: 0; background: none; color: inherit; font: inherit; text-align: inherit; cursor: pointer; }
.data-table__sort > .data-table__label { min-width: 0; }
.data-table__sort:hover .data-table__caret, .data-table__sort:focus-visible .data-table__caret { opacity: 1; }
.data-table__head > .data-table__cell--right .data-table__sort { flex-direction: row-reverse; }
.data-table__target { min-width: 44px; min-height: 44px; }
.data-table__more-columns { width: 100%; height: 44px; margin: 0; --padding-start: 0; --padding-end: 0; --color: var(--ep-primary-text); font-size: 11px; }
.data-table__more-columns::part(native) { justify-content: center; gap: 1px; padding: 0; }
.data-table__more-columns > ion-icon[slot="start"] { margin: 0; font-size: 12px; }
.data-table__more-columns-value { display: inline-flex; align-items: center; justify-content: center; gap: 2px; min-height: 44px; color: var(--ep-primary-text); }
@container (max-width: 600px) {
  .data-table__more-columns > ion-icon[slot="start"], .data-table__more-columns-value > ion-icon { display: none; }
}
/* Named for assistive tech, not painted. */
.data-table__sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
</style>
