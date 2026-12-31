<script setup lang="ts" generic="T extends object">
// The record list: one real table in every size, with Ionic controls inside and no network or business logic.
//
// What fits is decided by the table's OWN box, never the window: with the side menu open the box is far narrower
// than the screen. Columns that do not fit leave one at a time, the highest `priority` number first, and wait under
// their row: an arrow at the end of each row opens it there, and «+N» in the head counts them and opens the column
// chooser, where the person puts each one in the table or under the row. The first column names the row and never
// leaves, nor do the row actions (two buttons at most and «⋮»). Nothing scrolls sideways.
//
// On a phone the rows grow at the end of the scroll instead of paging: `rows` is then a WINDOW from the first row that
// the parent is asked to grow (`loadMore`, never `pageChange`), however long the query. Only the filter names the
// columns declare are sent: the server answers 422 `unknown_filter` to any other.
//
// The e2e tests of the apps find the table by its `testid` hooks: `<testid>-search`, `-add`, `-columns`, `-row` (key
// in `data-id`), `-row-<key>-<action>`, `-row-<key>-expand`, `-row-detail`, `-more-columns`, `-columns-modal`,
// `-column-<key>`, `-columns-automatic`, `-loading`, `-retry`, `-page-prev`, `-page-next`, `-filters-toggle`,
// `-filters-count`, `-filters-panel`, `-filter-<name>` (a range: `-filter-<key>_from`, `-filter-<key>_to`; a lookup
// adds `-chosen`, `-clear`, `-search`, `-option`, `-empty`, `-error`, `-field-error`), `-filters-apply`,
// `-filters-close`, `-download`, `-download-<xlsx|pdf|csv>`, `-import`, `-import-file`, `-list-actions`…
import { computed, provide, ref } from 'vue';

import { FileDropOverlay, useFileDrop } from '../FileDrop';
import { useComponentLocale } from '../locale';
import DataTableColumnsModal from './DataTableColumnsModal.vue';
import DataTableFilterPanel from './DataTableFilterPanel.vue';
import DataTableInfinite from './DataTableInfinite.vue';
import DataTablePager from './DataTablePager.vue';
import DataTableRowMenu from './DataTableRowMenu.vue';
import DataTableSelectionBar from './DataTableSelectionBar.vue';
import DataTableState from './DataTableState.vue';
import DataTableTable from './DataTableTable.vue';
import DataTableToolbar from './DataTableToolbar.vue';
import { useDataTableLabels } from './labels';
import { type DataTableListTools, filtersOfTheList, toolCount } from './listTools';
import { amountEnds, filterKeys, filterRows, rowKeyOf, searchRows } from './model';
import { NAME_SYLLABLES } from './nameSyllables';
import { DATA_TABLE_DEFAULTS, type DataTableEmits, type DataTableProps, type DataTableSlots } from './props';
import { actionsCellWidths, listRowActions } from './rowActions';
import type { TableQueryState } from './routeQuery';
import { rowTitle } from './rowTitle';
import type { DataTableAction, DataTableActionCell, DataTableRowKey } from './types';
import { useColumnChoice } from './useColumnChoice';
import { EXPAND_CELL_PX, useColumnFit } from './useColumnFit';
import { useColumnFilters } from './useColumnFilters';
import { useColumnSort } from './useColumnSort';
import { useContentAfter } from './useContentAfter';
import { useExpandedRows } from './useExpandedRows';
import { useFilterControls } from './useFilterControls';
import { useFilterPanel } from './useFilterPanel';
import { useGoneRows } from './useGoneRows';
import { useListTools } from './useListTools';
import { usePhoneWidth } from './useMediaQuery';
import { usePagination } from './usePagination';
import { useRowMenu } from './useRowMenu';
import { useRouteQuery } from './useRouteQuery';
import { useRowSelection } from './useRowSelection';
import { useSearch } from './useSearch';
import { useTableStates } from './useTableStates';

const props = withDefaults(defineProps<DataTableProps<T>>(), DATA_TABLE_DEFAULTS);
const emit = defineEmits<DataTableEmits<T>>();
const slots = defineSlots<DataTableSlots<T>>();

const root = ref<HTMLElement | null>(null);
const table = ref<{ $el: HTMLElement } | null>(null);
const { text: label } = useDataTableLabels(() => props.labels);
const locale = useComponentLocale();
const hooks = computed(() => props.testid?.trim() || undefined);
const tid = (suffix: string): string | undefined => (hooks.value ? `${hooks.value}-${suffix}` : undefined);
const keyOf = (row: T): string => rowKeyOf(row, props.rowKey ?? ('id' as DataTableRowKey<T>));
const rowId = (row: T, index: number): string => keyOf(row) || `#${index}`;
/** The columns the table paints: all but those only the download writes. */
const painted = computed(() => props.columns.filter((column) => !column.exportOnly));
const titleOf = (row: T): string => rowTitle(painted.value, row);
const isMobile = usePhoneWidth();
const { dropping } = useFileDrop(root, { enabled: () => props.fileDrop, onFiles: (files) => emit('filesDrop', files) });
const { contentAfter } = useContentAfter({ root, fill: () => props.fill }, (target, value) => {
  target.value = value;
});

// ── Pages ─────────────────────────────────────────────────────────────────────────────────────
// Before the column filters: their watcher starts the rows again from the first page as it is created.
const { clientPage, mobileShown, pageSizeNow, pager, goTo, setPageSize, loadMore } = usePagination<T>({
  serverSide: () => props.serverSide,
  rows: () => props.rows,
  clientRows: () => clientRows.value,
  total: () => props.total,
  page: () => props.page,
  pageSize: () => props.pageSize,
  windowed: () => isMobile.value,
  keyOf,
  askPage: (page) => emit('pageChange', page),
  askPageSize: (size) => emit('pageSizeChange', size),
  askMore: () => emit('loadMore'),
});
/** The rows start again from the first one: the own page and the grown window. */
const restartRows = (): void => {
  clientPage.value = 0;
  mobileShown.value = 0;
};

// ── Filters, sort and search ──────────────────────────────────────────────────────────────────
const { filterValues, filterColumns, filterCountNow, filtering, setFilters, clearFilters } = useColumnFilters<T>({
  columns: () => painted.value,
  filterFields: () => props.filterFields,
  filters: () => props.filters,
  serverSide: () => props.serverSide,
  update: (filters) => emit('update:filters', filters),
  query: (filters) => emit('filtersChange', filters),
  refiltered: restartRows,
});
const { filterPanelOpen, showFunnel, panelIsSheet, openFilterPanel, closeFilterPanel, toggleFilterPanel, applyFilterPanel } = useFilterPanel<T>({
  root,
  filterColumns: () => filterColumns.value,
  setFilters,
  inAddress: () => !!props.routeQuery,
});
const filterControls = useFilterControls<T>({ filterErrors: () => props.filterErrors, applied: () => filterValues.value, label });
const { refused } = filterControls;
const sorting = useColumnSort<T>({
  serverSide: () => props.serverSide,
  sort: () => props.sort,
  sortDir: () => props.sortDir,
  columns: () => painted.value,
  emit: (sort) => emit('sortChange', sort),
  // Reordering changes WHICH rows the accumulated window holds.
  reordered: () => {
    mobileShown.value = 0;
  },
});
const { q, onSearch, resetSearch } = useSearch(props, {
  restart: restartRows,
  update: (value) => emit('update:search', value),
  clearFilters,
});
const clientRows = computed(() => {
  const filters = amountEnds(filterColumns.value, filterValues.value, locale.value);
  return sorting.sortedRows(filterRows(searchRows(props.rows, props.searchKeys, q.value), filterColumns.value, filters));
});

// ── The list's tools: «Download», «Import» and the project's pieces ──────────────────────────
const listQuery = computed(() => props.table?.listQuery.value);
const tools = useListTools({ listQuery: () => listQuery.value });
const listTools = computed<DataTableListTools | undefined>(() => {
  const offered: DataTableListTools = {
    listQuery: listQuery.value,
    exportList: tools.download.value ? tools.exportList : undefined,
    pieces: tools.pieces.value,
    title: props.title,
    columns: props.columns,
    ...filtersOfTheList({ filterColumns: filterColumns.value, filters: filterValues.value }, props.screenFilters, listQuery.value?.params),
    importable: props.importable,
    importing: props.importing,
  };
  return toolCount(offered) > 0 ? offered : undefined;
});

// ── What is painted instead of rows, and the chrome around them ──────────────────────────────
const hasSearch = computed(() => props.searchable || props.searchKeys.length > 0);
const hasToolbar = computed(
  () =>
    !!props.title ||
    hasSearch.value ||
    props.columnPicker ||
    props.addable ||
    !!props.primaryAction ||
    !!listTools.value ||
    filterColumns.value.length > 0 ||
    !!slots.filters ||
    !!slots.toolbar,
);
const { awaitingRows, loadFailed, errorReason, showTopbar, pageSizeSelectable, showPager, noMatches } = useTableStates(props, {
  query: () => q.value,
  filtering: () => filtering.value,
  hasToolbar: () => hasToolbar.value,
  pages: () => pager.value.pages,
  label,
});
const stateLabels = computed(() => ({ loading: label('loading'), errorTitle: label('loadError'), retry: label('retry'), reset: label('showAll') }));
const emptyText = computed(() => (noMatches.value ? (props.noMatchesMessage ?? label('noMatches')) : (props.emptyMessage ?? label('empty'))));
/** Which rows the list holds. Another search, filter, sort or page size starts the end of the scroll again: the search
 *  box waits a moment before it searches, and an end reached meanwhile asked for more of the rows before. */
const listRun = computed(() => JSON.stringify([q.value, filterValues.value, sorting.current.value, pageSizeNow.value]));
const infinite = computed(() => ({
  disabled: !pager.value.canLoadMore || awaitingRows.value,
  shown: pager.value.visible,
  failed: loadFailed.value,
  waiting: props.loading,
  label: label('loadingMore'),
}));

// ── Selection and row actions ─────────────────────────────────────────────────────────────────
const { selection, allSelected, setSelection, toggleRow, toggleAll, letGo } = useRowSelection<T>({
  selected: () => props.selected,
  visible: () => pager.value.visible,
  keyOf,
  emit: (keys) => emit('update:selected', keys),
});
useGoneRows<T>({
  rows: () => props.rows,
  total: () => (props.serverSide ? props.total : props.rows.length),
  // A table that holds every row pages and searches them itself: `rows` is always the whole list.
  view: () => (props.serverSide ? JSON.stringify([listRun.value, props.page, listQuery.value]) : ''),
  waiting: () => props.loading || !!props.error,
  keyOf,
  gone: letGo,
});
const hasActions = computed(() => props.actions.length > 0 || !!slots['row-actions']);
const rowActions = (row: T): DataTableActionCell<T> =>
  listRowActions(props.actions, row, { maxInline: actionsFolded.value ? 0 : props.maxInlineActions, title: titleOf(row) });
const runAction = (action: DataTableAction<T>, row: T): void => emit('action', { actionId: action.id, row });
const rowMenu = useRowMenu<T>({ rows: () => props.rows, keyOf, menuOf: (row) => rowActions(row).menu, run: runAction });
const { open: rowMenuOpen, event: rowMenuEvent, row: menuRow, actions: menuActions, openFor: openRowMenu, pick: pickMenuAction } = rowMenu;

// ── Columns: what fits the box, what waits under the row ──────────────────────────────────────
const { choice, placements, automatic, place, reset: resetColumns, choose } = useColumnChoice<T>({
  columns: () => painted.value,
  given: () => props.columnChoice,
  tell: (choice) => emit('update:columnChoice', choice),
});
const { fit, actionsPx, actionsFolded, nameWordBreaks, widths, tight } = useColumnFit<T>({
  box: () => table.value?.$el ?? null,
  columns: () => painted.value,
  placements: () => placements.value,
  fixedPx: () => (props.selectable ? EXPAND_CELL_PX : 0),
  actions: () =>
    hasActions.value
      ? actionsCellWidths(props.actions, pager.value.visible, { maxInline: props.maxInlineActions, extraButtons: slots['row-actions'] ? 1 : 0 })
      : null,
});
provide(NAME_SYLLABLES, nameWordBreaks);
const byKey = computed(() => new Map(painted.value.map((column) => [column.key, column])));
const shownColumns = computed(() => fit.value.shown.flatMap((key) => byKey.value.get(key) ?? []));
const hiddenColumns = computed(() => fit.value.hidden.flatMap((key) => byKey.value.get(key) ?? []));
const { expanded, toggle: toggleExpanded, set: setExpanded } = useExpandedRows({ given: () => props.expanded, tell: (key) => emit('update:expanded', key) });
const columnsOpen = ref(false);

// ── The address: what the person sees comes back on a reload, Back or a shared link (`routeQuery`) ──
const routeState = (): TableQueryState => ({
  search: q.value,
  ...sorting.current.value,
  filters: { ...filterValues.value },
  page: (props.serverSide ? (props.page ?? 0) : clientPage.value) + 1,
  size: pageSizeNow.value,
  columns: { ...choice.value },
  expanded: expanded.value,
  open: props.record ?? null,
  modal: props.record != null ? 'record' : filterPanelOpen.value ? 'filters' : columnsOpen.value ? 'columns' : null,
});
const firstState = routeState();
/** What the address has open over the list: one of the table's dialogs, or the page's record in its window. */
function showDialog({ modal, open }: Pick<TableQueryState, 'modal' | 'open'>): void {
  if (modal !== 'filters') closeFilterPanel();
  else if (showFunnel.value) openFilterPanel();
  columnsOpen.value = modal === 'columns' && props.columnPicker && painted.value.length > 1;
  const record = modal === 'record' ? open : null;
  if (record !== (props.record ?? null)) emit('update:record', record);
}
/** The address's state put on the table in the order the parent needs it: the page last. */
function applyAddress(changes: Partial<TableQueryState>): void {
  if (changes.size !== undefined) setPageSize(changes.size);
  if (changes.sort !== undefined || changes.dir !== undefined) sorting.set({ ...sorting.current.value, ...changes });
  if (changes.filters) setFilters(changes.filters);
  if (changes.search !== undefined) onSearch(changes.search);
  if (changes.columns) choose(changes.columns);
  if (changes.expanded !== undefined) setExpanded(changes.expanded);
  if ('modal' in changes || 'open' in changes) showDialog({ ...routeState(), ...changes });
  if (changes.page !== undefined) goTo(changes.page - 1);
}
useRouteQuery({
  key: props.routeQuery,
  config: () => ({
    defaults: { sort: firstState.sort, dir: firstState.dir, size: firstState.size },
    pageSizes: props.pageSizeOptions,
    filterNames: filterColumns.value.flatMap(filterKeys),
    columnKeys: painted.value.map((column) => column.key),
    sortKeys: painted.value.filter(sorting.isSortable).map((column) => column.key),
  }),
  state: routeState,
  apply: applyAddress,
});
/** The slots a row paints: `row-actions` and every column's cell, whether in the table or under the row. */
const rowSlots = (): string[] => [...(slots['row-actions'] ? ['row-actions'] : []), ...painted.value.flatMap((c) => (c.cell ? [c.cell] : []))];
</script>

<template>
  <div
    ref="root"
    :class="['data-table', { 'data-table--fill': fill, 'data-table--content-after': contentAfter }]"
  >
    <FileDropOverlay
      v-if="dropping"
      :heading="label('fileDrop')"
      :hint="label('fileDropHint')"
      :testid="tid('file-drop')"
    />
    <div
      :class="['data-table__surface', { 'data-table__surface--panel': filterPanelOpen }]"
      :aria-busy="loading ? 'true' : undefined"
    >
      <div
        v-if="showTopbar"
        class="data-table__bar"
      >
        <DataTableToolbar
          :title="title"
          :load-failed="loadFailed"
          :awaiting-rows="awaitingRows"
          :count="pager.count"
          :has-search="hasSearch"
          :search="q"
          :search-placeholder="searchPlaceholder"
          :column-picker="columnPicker && painted.length > 1"
          :is-mobile="isMobile"
          :page-size-selectable="pageSizeSelectable"
          :page-size="pageSizeNow"
          :page-size-options="pageSizeOptions"
          :show-funnel="showFunnel"
          :filter-panel-open="filterPanelOpen"
          :filtering="filtering"
          :refused="refused"
          :filter-count="filterCountNow"
          :addable="addable"
          :primary-action="primaryAction"
          :list-tools="listTools"
          :labels="labels"
          :testid="hooks"
          @search="onSearch"
          @columns="columnsOpen = true"
          @page-size="setPageSize"
          @filters="toggleFilterPanel"
          @add="emit('add')"
          @primary-action="emit('primaryAction')"
          @import="emit('import', $event)"
        >
          <template
            v-if="slots.filters"
            #filters
          >
            <slot name="filters" />
          </template>
          <template
            v-if="slots.toolbar"
            #toolbar
          >
            <slot name="toolbar" />
          </template>
        </DataTableToolbar>
        <DataTableSelectionBar
          v-if="selectable && selection.size > 0"
          :count="selection.size"
          :labels="labels"
          @clear="setSelection(new Set())"
        />
      </div>

      <DataTableState
        v-if="awaitingRows"
        kind="loading"
        :labels="{ ...stateLabels, empty: '' }"
        :testid="hooks"
      />
      <DataTableState
        v-else-if="loadFailed"
        kind="error"
        :labels="{ ...stateLabels, empty: '' }"
        :error-reason="errorReason"
        :testid="hooks"
        @retry="emit('retry')"
      />
      <DataTableState
        v-else-if="pager.visible.length === 0"
        kind="empty"
        :labels="{ ...stateLabels, empty: emptyText }"
        :can-reset="noMatches"
        :testid="hooks"
        @reset="resetSearch"
      >
        <template
          v-if="slots.empty"
          #empty
        >
          <slot name="empty" />
        </template>
      </DataTableState>

      <template v-else>
        <DataTableTable
          ref="table"
          :visible="pager.visible"
          :rows="rows"
          :shown="shownColumns"
          :hidden="hiddenColumns"
          :sorting="sorting"
          :key-of="keyOf"
          :row-id="rowId"
          :title-of="titleOf"
          :row-actions="rowActions"
          :expanded="expanded"
          :current="current ?? null"
          :selectable="selectable"
          :all-selected="allSelected"
          :selection="selection"
          :has-actions="hasActions"
          :actions-px="actionsPx"
          :widths="widths"
          :tight="tight"
          :row-clickable="rowClickable"
          :column-picker="columnPicker"
          :caption="title"
          :labels="labels"
          :testid="hooks"
          @sort="sorting.onHeaderClick"
          @select-all="toggleAll"
          @open="emit('rowClick', $event)"
          @select="toggleRow"
          @action="runAction($event.action, $event.row)"
          @menu="openRowMenu"
          @toggle="emit('toggle', $event)"
          @expand="toggleExpanded"
          @columns="columnsOpen = true"
        >
          <template
            v-for="name in rowSlots()"
            :key="name"
            #[name]="slotProps"
          >
            <slot
              :name="name"
              v-bind="slotProps"
            />
          </template>
        </DataTableTable>
        <DataTableInfinite
          v-if="isMobile"
          :key="listRun"
          v-bind="infinite"
          @more="loadMore"
        />
      </template>

      <DataTableRowMenu
        v-if="actions.length"
        :open="rowMenuOpen"
        :event="rowMenuEvent"
        :row="menuRow"
        :actions="menuActions"
        :hook="menuRow ? tid(`row-${keyOf(menuRow)}`) : undefined"
        @pick="pickMenuAction"
        @dismiss="rowMenuOpen = false"
      />

      <DataTablePager
        v-if="showPager"
        :pager="pager"
        :windowed="isMobile"
        :awaiting-rows="awaitingRows"
        :size-select="!hasToolbar && pageSizeSelectable"
        :page-size="pageSizeNow"
        :page-size-options="pageSizeOptions"
        :entity-label="entityLabel"
        :labels="labels"
        :testid="hooks"
        @go="goTo"
        @page-size="setPageSize"
      />

      <DataTableFilterPanel
        v-if="filterPanelOpen"
        :filter-columns="filterColumns"
        :applied="filterValues"
        :controls="filterControls"
        :filtering="filtering"
        :sheet="panelIsSheet"
        :labels="labels"
        :testid="hooks"
        @apply="applyFilterPanel"
        @clear="clearFilters"
        @close="closeFilterPanel"
      />

      <DataTableColumnsModal
        v-if="columnPicker && painted.length > 1"
        :open="columnsOpen"
        :columns="painted"
        :shown="shownColumns"
        :automatic="automatic"
        :preview-row="pager.visible[0]"
        :choice="choice"
        :labels="labels"
        :testid="hooks"
        @place="place"
        @automatic="resetColumns"
        @close="columnsOpen = false"
      >
        <template
          v-for="name in rowSlots()"
          :key="name"
          #[name]="slotProps"
        >
          <slot
            :name="name"
            v-bind="slotProps"
          />
        </template>
      </DataTableColumnsModal>
    </div>
  </div>
</template>

<style scoped src="./controls.css"></style>

<style scoped>
.data-table {
  --background: var(--ion-card-background, var(--ion-background-color, #ffffff));
  --color: var(--ion-text-color, #1c1b17);
  --color-muted: var(--ion-color-medium, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.55));
  --border-color: var(--ion-color-step-150, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.12));
  --border-color-soft: var(--ion-color-step-100, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.07));
  --control-border: color-mix(in srgb, var(--color) 22%, transparent);
  --header-background: var(--ion-color-step-100, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.04));
  --row-hover: var(--ion-color-step-50, rgba(var(--ion-text-color-rgb, 24, 24, 27), 0.03));
  --primary: var(--ion-color-primary, #0091ce);
  --primary-contrast: var(--ion-color-primary-contrast, #ffffff);
  --border-radius: 16px;
  --font: var(--ion-font-family, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif);
  /* The filters sheet below 834 px: where the content area begins and ends, and the safe area its
     footer keeps. `useFilterSheet` publishes the measured ones while it is open. */
  --data-table-sheet-top: 0px;
  --data-table-sheet-bottom: 0px;
  --data-table-sheet-safe-bottom: env(safe-area-inset-bottom, 0px);

  display: block;
  container-type: inline-size;
  color: var(--color);
  font-family: var(--font);
  box-shadow: var(--ep-shadow-sm);
  /* Clipped, not scrolled: a box that scrolls would hold the filters panel's sticky footer instead of the screen. */
  overflow: clip;
}
/* The shell's global `*` asks for thin scrollbars; the table keeps the browser's own. */
.data-table :deep(*) { scrollbar-width: auto; }
.data-table__surface { position: relative; display: flex; flex-direction: column; border-radius: var(--border-radius); overflow: clip; background: var(--background); }
.data-table > .data-table__surface { border: 1px solid var(--border-color-soft); }
.data-table > .data-table__surface > .data-table__bar,
.data-table > .data-table__surface > .data-table__pager { background: color-mix(in srgb, var(--header-background) 65%, var(--background)); }

/* `fill`: the table takes the container's height; rows scroll inside; the pager stays. */
.data-table--fill { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.data-table--fill .data-table__surface { flex: 1 1 auto; min-height: 0; }
.data-table--fill .data-table__bar, .data-table--fill .data-table__pager { flex: 0 0 auto; }
.data-table--fill .data-table__scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
/* Without rows only a state block is painted: it fills the gap between toolbar and pager, and scrolls inside it when it is taller. */
.data-table--fill .data-table__empty, .data-table--fill .data-table__error, .data-table--fill .data-table__loading { flex: 1 1 auto; min-height: 0; overflow: auto; }
/* On a phone the list scrolls WITH the page; the box only grows when content follows it. */
@media (max-width: 640px) {
  .data-table--fill .data-table__surface { flex: 1 0 auto; }
  .data-table--fill .data-table__scroll { flex: 0 0 auto; }
  .data-table--fill.data-table--content-after { height: auto; flex-shrink: 0 !important; }
  /* With nothing after it, too: at the container's height (`overflow: hidden`) it would clip its rows
     and its pager and leave the page nothing to scroll. */
  .data-table--fill:not(.data-table--content-after) { height: auto; min-height: 100%; }
}

.data-table__bar { display: flex; flex-direction: column; gap: 0.6rem; padding: 0.65rem 1rem; border-bottom: 1px solid var(--border-color); background: var(--header-background); }
/* On a phone narrower than 375 px the toolbar keeps the 8 px of the cells under it: its search box gains the room its
   hint needs. */
@media (max-width: 374px) { .data-table__bar { padding-inline: 0.5rem; } }

/* ≥ 834px: while the filters panel is open the surface is a grid of TWO columns (list | 360px panel): the list
   narrows and gives up columns, and nothing is covered (Square Dashboard). */
@media (min-width: 834px) {
  .data-table__surface--panel { display: grid; grid-template-columns: minmax(0, 1fr) 360px; grid-template-rows: auto minmax(0, 1fr) auto; }
  .data-table__surface--panel > .data-table__bar { grid-column: 1; grid-row: 1; }
  .data-table__surface--panel > .data-table__scroll, .data-table__surface--panel > .data-table__empty, .data-table__surface--panel > .data-table__error, .data-table__surface--panel > .data-table__loading { grid-column: 1; grid-row: 2; min-height: 0; overflow: auto; }
  .data-table__surface--panel > .data-table__pager { grid-column: 1; grid-row: 3; }
  .data-table__surface--panel > .data-table__drawer { position: static; grid-column: 2; grid-row: 1 / -1; width: auto; max-width: none; height: auto; min-height: 0; animation: none; }
}
</style>

<style>
/* Unscoped: the checkboxes of the head and of the rows are painted by DataTableTable and DataTableRow, which a
   scoped rule here does not reach. */
.data-table ion-checkbox { --size: 24px; width: 44px; height: 44px; margin: -10px; display: grid; place-items: center; }
</style>
