<script setup lang="ts" generic="T extends object">
// One record as a row of the table: its checkbox, its first column as the row's header, a cell per column in the
// table, the arrow that opens it when columns wait under it, and its actions. The table keeps what is selected and
// opened; this paints it and hands every pick over.
import { IonCheckbox, IonIcon } from '@ionic/vue';
import { computed } from 'vue';

import { isPlainText, keepsTextWhole, stopsRowOpen } from './cellTypes';
import DataTableCell from './DataTableCell.vue';
import DataTableRowActions from './DataTableRowActions.vue';
import type { DataTableCellSlot } from './props';
import type { DataTableColumn, DataTableLabels } from './types';
import { DATA_ROW_DEFAULTS, type DataRowEmits, type DataRowProps, useDataRow } from './useDataRow';
import { usePartChrome } from './usePartChrome';

const props = withDefaults(
  defineProps<
    DataRowProps<T> & {
      /** The columns in the table, the identity first. */
      shown: DataTableColumn<T>[];
      /** The row's name, for its arrow («Show hidden fields: Carlos»). */
      title: string;
      /** Some column waits under the row: it ends with the arrow that opens it. */
      expandable?: boolean;
      expanded?: boolean;
      /** The page shows this row beside the list. */
      current?: boolean;
      /** The keys of the columns narrower than their widest cell. */
      tight?: ReadonlySet<string>;
      /** The id of the row that opens under it. */
      childId: string;
      labels?: Partial<DataTableLabels>;
    }
  >(),
  { ...DATA_ROW_DEFAULTS, expandable: false, expanded: false, current: false, tight: () => new Set<string>(), labels: undefined },
);

const emit = defineEmits<DataRowEmits<T> & { expand: [key: string] }>();
defineSlots<{ 'row-actions'?: (props: { row: T }) => unknown } & Record<string, DataTableCellSlot<T> | undefined>>();

const { ICONS, icon, label } = usePartChrome(props);
const { isUnfolded, open, onKeydown, onPointerdown, onCellTap } = useDataRow<T>(props, (row) => emit('open', row));
const expandName = computed(() => {
  const action = label(props.expanded ? 'closeRow' : 'openRow');
  return props.title ? label('rowAction', { action, name: props.title }) : action;
});
const alignClass = (column: DataTableColumn<T>) => (column.align ? `data-table__cell--${column.align}` : undefined);
/** The last column beside the name stays when its text does not fit (`useColumnFit`): it breaks between words, as the
 *  name does, rather than end in «…», which a tablet gives no title to read whole. */
const wraps = (column: DataTableColumn<T>, index: number): boolean =>
  index === 1 && props.shown.length === 2 && props.tight.has(column.key) && isPlainText(column);

function onCellClick(event: MouseEvent, column: DataTableColumn<T>): void {
  if (stopsRowOpen(column)) event.stopPropagation();
}
</script>

<template>
  <tr
    :class="[
      'data-table__row',
      {
        'data-table__row--selected': selectable && selected,
        'data-table__row--clickable': clickable,
        'data-table__row--expanded': expanded,
        'data-table__row--current': current,
      },
    ]"
    :aria-current="current ? 'true' : undefined"
    :data-testid="testid ? `${testid}-row` : undefined"
    :data-id="testid ? rowId : undefined"
    :tabindex="clickable ? 0 : undefined"
    @click="open"
    @keydown="onKeydown"
  >
    <td
      v-if="selectable"
      class="data-table__select-cell"
      @click.stop
    >
      <ion-checkbox
        :checked="selected"
        :aria-label="selectLabel"
        @ion-change="emit('select', rowId)"
      />
    </td>
    <component
      :is="index === 0 ? 'th' : 'td'"
      v-for="(column, index) in shown"
      :key="column.key"
      :scope="index === 0 ? 'row' : undefined"
      :data-column="column.key"
      :class="['data-table__cell', alignClass(column), { 'data-table__cell--identity': index === 0, 'data-table__cell--whole': keepsTextWhole(column), 'data-table__cell--date': column.cellType === 'date', 'data-table__cell--wraps': wraps(column, index) }]"
      @click="onCellClick($event, column)"
    >
      <DataTableCell
        :column="column"
        :row="row"
        :unfolded="isUnfolded(column)"
        :tight="tight.has(column.key)"
        @toggle="emit('toggle', $event)"
        @text-pointerdown="onPointerdown"
        @text-click="onCellTap($event, column)"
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
    <td
      v-if="expandable"
      class="data-table__cell data-table__cell--expand"
      @click.stop
    >
      <!-- A native button: Ionic's would keep aria-expanded on its host, where no screen reader hears it change. -->
      <button
        type="button"
        class="data-table__expand data-table__target"
        :aria-expanded="expanded"
        :aria-controls="childId"
        :aria-label="expandName"
        :title="expandName"
        :data-testid="testid ? `${testid}-row-${rowId}-expand` : undefined"
        @click="emit('expand', rowId)"
      >
        <ion-icon
          :icon="icon(ICONS.expand)"
          aria-hidden="true"
        />
      </button>
    </td>
    <td
      v-if="hasActions"
      class="data-table__cell data-table__cell--actions"
      @click.stop
    >
      <DataTableRowActions
        :row="row"
        :row-id="rowId"
        :items="actions.items"
        :menu="actions.menu"
        :testid="testid"
        :more-label="moreLabel"
        @action="emit('action', $event)"
        @menu="emit('menu', $event, row)"
      >
        <template #row-actions>
          <slot
            name="row-actions"
            :row="row"
          />
        </template>
      </DataTableRowActions>
    </td>
  </tr>
</template>

<style scoped src="./controls.css"></style>

<style scoped>
.data-table__row { background: var(--background); }
/* Each cell its own stacking context: Ionic's ion-toggle carries the sticky head's z-index and would paint over it. */
.data-table__row > td, .data-table__row > th { height: 60px; min-width: 0; padding: 6px 8px; border-bottom: 1px solid var(--border-color-soft); font-weight: inherit; text-align: start; vertical-align: middle; overflow: hidden; isolation: isolate; }
.data-table__row > .data-table__select-cell { padding: 0; text-align: center; }
.data-table__row > .data-table__cell--expand { padding: 0; text-align: center; }
.data-table__row > .data-table__cell--actions { padding-inline-start: 8px; padding-inline-end: 0; text-align: right; }
.data-table__row > .data-table__cell--identity { padding-inline: 4px; }
.data-table__cell--identity :deep(.data-table__text) { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: break-word; word-break: normal; }
.data-table__cell--wraps :deep(.data-table__text) { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: break-word; word-break: normal; }
.data-table__cell--identity :deep(.data-table__text .ep-text-whole) { display: inline-block; }
.data-table__cell--wraps :deep(.data-table__text .ep-text-whole) { display: inline-block; }
[data-measuring] .data-table__cell--wraps :deep(.data-table__text) { white-space: nowrap; }
.data-table__row--expanded { background: linear-gradient(var(--row-hover), var(--row-hover)), var(--background); }
@media (hover: hover) {
  .data-table__row:hover { background: linear-gradient(var(--row-hover), var(--row-hover)), var(--background); }
}
.data-table__row.data-table__row--selected { background: linear-gradient(color-mix(in srgb, var(--primary) 10%, transparent), color-mix(in srgb, var(--primary) 10%, transparent)), var(--background); }
/* The row the page shows beside the list: the primary tint and a bar at its start, as a mail program marks the open one. */
.data-table__row.data-table__row--current { background: linear-gradient(color-mix(in srgb, var(--primary) 10%, transparent), color-mix(in srgb, var(--primary) 10%, transparent)), var(--background); }
.data-table__row--current > :first-child { box-shadow: inset 3px 0 0 var(--primary); }
.data-table__row--clickable { cursor: pointer; }
.data-table__row--clickable:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
.data-table__target { min-width: 44px; min-height: 44px; }
.data-table__expand { display: inline-grid; place-items: center; width: 44px; padding: 0; border: 0; background: none; color: var(--ep-text-muted); cursor: pointer; }
.data-table__expand:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
.data-table__expand ion-icon { font-size: 20px; transition: transform var(--ep-transition); }
.data-table__row--expanded .data-table__expand ion-icon { transform: rotate(180deg); }
</style>
