<script setup lang="ts">
// The table's toolbar row: its title with the records counted, the search box, the page's own filters, the button
// that opens the column chooser, rows per page, the filters funnel, the list's tools and the create and primary
// buttons. The table keeps what each control changes: this row paints them and hands every pick over.
import { IonButton, IonIcon, IonSearchbar, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, onMounted, onUpdated, ref } from 'vue';

import DataTableListTools from './DataTableListTools.vue';
import { type DataTableListTools as ListTools, toolCount } from './listTools';
import { syncSearchbarInputName } from './searchbarName';
import type { DataTableLabels, DataTablePrimaryAction } from './types';
import { usePartChrome } from './usePartChrome';
import { useToolsCrowd } from './useToolsCrowd';

const props = withDefaults(
  defineProps<{
    title: string;
    /** The last load failed: nothing current to count. */
    loadFailed: boolean;
    /** The first rows are loading: nothing to count yet. */
    awaitingRows: boolean;
    /** The records counted next to the title. */
    count: number;
    hasSearch: boolean;
    /** The query in the search box. */
    search: string;
    /** Hint of the search box. Default: the «Search…» label. */
    searchPlaceholder?: string;
    /** The button that opens the column chooser. */
    columnPicker: boolean;
    /** A phone: no rows-per-page select (its rows grow at the end of the scroll). */
    isMobile: boolean;
    pageSizeSelectable: boolean;
    pageSize: number;
    pageSizeOptions: number[];
    /** The funnel that opens the filters panel. */
    showFunnel: boolean;
    filterPanelOpen: boolean;
    /** Some filter is applied: the funnel is solid and counts them. */
    filtering: boolean;
    /** A filter was refused: the funnel turns red. */
    refused: boolean;
    /** The filtered columns (a range counts once). */
    filterCount: number;
    addable: boolean;
    primaryAction?: DataTablePrimaryAction;
    /** «Download», «Import» and the project's pieces; none without them. */
    listTools?: ListTools;
    labels?: Partial<DataTableLabels>;
    testid?: string;
  }>(),
  { searchPlaceholder: undefined, primaryAction: undefined, listTools: undefined, labels: undefined, testid: undefined },
);

const emit = defineEmits<{
  search: [value: string];
  /** The column chooser was asked for. */
  columns: [];
  pageSize: [size: number];
  /** The funnel was pressed: the filters panel opens, or closes. */
  filters: [];
  add: [];
  primaryAction: [];
  import: [file: File];
}>();

const { ICONS, icon, label, tid } = usePartChrome(props);
const root = ref<HTMLElement | null>(null);
const searchHint = computed(() => props.searchPlaceholder ?? label('search'));
const toolsCount = computed(() => (props.listTools ? toolCount(props.listTools) : 0));
const crowded = useToolsCrowd({ bar: () => root.value, count: () => toolsCount.value });
/** On a phone, or where the row has no room for each, more than one tool folds into «List actions». */
const toolsFolded = computed(() => toolsCount.value > 1 && (props.isMobile || crowded.value));
const funnelName = computed(() => {
  if (props.refused) return label('filtersInvalid');
  const n = props.filterCount;
  if (!n) return label('filters');
  return label(n === 1 ? 'filtersActiveOne' : 'filtersActiveMany', { n });
});

function onSearch(ev: Event): void {
  emit('search', (ev.target as HTMLInputElement | null)?.value ?? '');
}
const onPageSizeSelect = (ev: CustomEvent<{ value?: unknown }>): void => emit('pageSize', Number(ev.detail.value));

// The search box is named after its hint, and its clear button with its own text, after every render.
function nameSearchBox(): void {
  syncSearchbarInputName(root.value, () => searchHint.value, () => label('clearSearch'));
}
onMounted(nameSearchBox);
onUpdated(nameSearchBox);
</script>

<template>
  <div
    ref="root"
    :class="['data-table__bar-main', { 'data-table__bar-main--titled': !!title && !!listTools }]"
  >
    <div
      v-if="title"
      class="data-table__title-wrap"
    >
      <h2 class="data-table__title">
        {{ title }}
      </h2>
      <span
        v-if="!loadFailed && !awaitingRows"
        class="data-table__title-count"
      >{{ count }}</span>
    </div>
    <div
      v-if="hasSearch"
      class="data-table__search"
    >
      <ion-searchbar
        class="ion-no-border"
        :data-testid="tid('search')"
        :value="search"
        :placeholder="searchHint"
        :debounce="250"
        @ion-input="onSearch"
      />
    </div>
    <slot name="filters" />
    <span class="data-table__spacer" />
    <ion-button
      v-if="columnPicker"
      class="data-table__columns-button"
      size="small"
      fill="outline"
      :aria-label="label('columnsVisible')"
      :title="label('columnsVisible')"
      :data-testid="tid('columns')"
      @click="emit('columns')"
    >
      <ion-icon
        slot="icon-only"
        :icon="icon(ICONS.columns)"
        aria-hidden="true"
      />
    </ion-button>
    <ion-select
      v-if="pageSizeSelectable && !isMobile"
      class="data-table__page-size-select"
      interface="popover"
      :aria-label="label('rowsPerPage')"
      :value="pageSize"
      @ion-change="onPageSizeSelect"
    >
      <ion-select-option
        v-for="size in pageSizeOptions"
        :key="size"
        :value="size"
      >
        {{ size }}
      </ion-select-option>
    </ion-select>
    <!-- The funnel, solid while filtering, with the count of filtered columns.
         A toggle (`aria-pressed`): an ion-button hands a CHANGED aria-label/-pressed/-checked to its
         native button, never an aria-expanded (it stays on the host, where no reader sees it). -->
    <ion-button
      v-if="showFunnel"
      class="data-table__filter-button"
      size="small"
      :fill="filterPanelOpen || filtering ? 'solid' : 'outline'"
      :color="refused ? 'danger' : undefined"
      :data-invalid="refused ? 'true' : undefined"
      :title="label('filters')"
      :aria-label="funnelName"
      :aria-pressed="filterPanelOpen ? 'true' : 'false'"
      :data-testid="tid('filters-toggle')"
      @click="emit('filters')"
    >
      <ion-icon
        slot="icon-only"
        :icon="icon(ICONS.filters)"
        aria-hidden="true"
      />
      <span
        v-if="filtering"
        class="data-table__filter-count"
        aria-hidden="true"
        :data-testid="tid('filters-count')"
      >{{ filterCount }}</span>
    </ion-button>
    <DataTableListTools
      v-if="listTools"
      v-bind="listTools"
      :folded="toolsFolded"
      :labels="labels"
      :testid="testid"
      @import="emit('import', $event)"
    />
    <!-- The «+» says it alone: its label is its accessible name and its tooltip. -->
    <ion-button
      v-if="addable"
      class="data-table__primary-button data-table__add-button"
      :data-testid="tid('add')"
      size="small"
      :aria-label="label('add')"
      :title="label('add')"
      @click="emit('add')"
    >
      <ion-icon
        slot="icon-only"
        :icon="icon(ICONS.add)"
        aria-hidden="true"
      />
    </ion-button>
    <ion-button
      v-if="primaryAction"
      class="data-table__primary-button data-table__add-button"
      :class="{ 'data-table__add-button--labelled': primaryAction.showLabel }"
      :data-testid="tid('primary-action')"
      size="small"
      :aria-label="primaryAction.showLabel ? undefined : primaryAction.label"
      :title="primaryAction.label"
      @click="emit('primaryAction')"
    >
      <template v-if="primaryAction.showLabel">
        <ion-icon
          slot="start"
          :icon="icon(primaryAction.icon ?? ICONS.add)"
          aria-hidden="true"
        />{{ primaryAction.label }}
      </template>
      <ion-icon
        v-else
        slot="icon-only"
        :icon="icon(primaryAction.icon ?? ICONS.add)"
        aria-hidden="true"
      />
    </ion-button>
    <slot name="toolbar" />
  </div>
</template>

<style scoped src="./controls.css"></style>

<style scoped>
/* ONE flex row that wraps item by item; the spacer pushes the right cluster to the edge. */
.data-table__bar-main { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.data-table__bar-main > ion-button { --padding-start: 0.5rem; --padding-end: 0.5rem; margin: 0; }
.data-table__spacer { flex: 1 1 0; min-width: 0; align-self: stretch; }
@media (max-width: 1024px) { .data-table__spacer { display: none; } }
.data-table__title-wrap { display: flex; align-items: baseline; gap: 0.5rem; }
.data-table__title { font-size: 15px; font-weight: 600; line-height: 1; margin: 0; letter-spacing: inherit; }
.data-table__title-count { font-size: 12px; font-weight: 500; color: var(--color-muted); }

/* Search box: does not grow (the spacer takes the gap); shrinks to its minimum, then wraps. Its
   ion-searchbar rules live in the unscoped block below. */
.data-table__search { flex: 0 1 22rem; min-width: 12rem; max-width: 24rem; }
/* The search box takes its own line on a phone and on a tablet: beside the row's selects and buttons it shrank to its
   minimum and its hint was cut. After the rule above, which has the same weight. */
@media (max-width: 1024px) { .data-table__search { flex-basis: 100%; max-width: none; } }
/* Narrower than 375 px, the field takes the whole line: Ionic's 12px each side left a list's hint no room. */
@media (max-width: 374px) { .data-table__search ion-searchbar { padding-inline: 0; } }
/* There the list's tools go at the end of the title's line, which has room, so the line of the controls does not grow;
   the title gives up width to them and wraps between words, never under its longest word: a control that does not fit
   beside it goes to the next line instead of being painted over it. */
@media (max-width: 1024px) {
  .data-table__bar-main--titled > :not(.data-table__title-wrap, .data-table__list-tools) { order: 1; }
  .data-table__bar-main--titled > .data-table__title-wrap { flex: 1 1 0; min-width: min-content; }
}
/* One clear cross: Chromium's native cancel button of `type=search` hidden. Alone in its rule. */
.data-table__search :deep(input::-webkit-search-cancel-button) { -webkit-appearance: none; appearance: none; display: none; }
/* The example text ends in «…» where the box is short of it (otherwise, at 820px it is cut with no sign,
   measured in Chromium). At 16 px, as every other field, not Ionic's 17: a 360 px phone with the interface at 120 %
   leaves its hint 204 px. */
.data-table__search :deep(.searchbar-input) { text-overflow: ellipsis; font-size: 16px; }

/* The toolbar's main buttons («Add», `primaryAction`): filled (controls.css), a 44px square icon like the funnel; a
   primary action that keeps its text (`showLabel`) grows to fit it. */
.data-table__add-button { min-height: 44px; min-width: 44px; --border-radius: 10px; --padding-start: 0; --padding-end: 0; margin: 0; }
.data-table__add-button--labelled { --padding-start: 0.9rem; --padding-end: 1rem; font-weight: 600; }
.data-table__add-button--labelled ion-icon { margin-inline-end: 0.35rem; }

/* The column chooser: a 44px tool button like the funnel. */
.data-table__columns-button { --padding-start: 0; --padding-end: 0; --border-radius: 10px; width: 44px; height: 44px; margin: 0; }
/* Toolbar selects: visible background and border, like the search box. */
.data-table__page-size-select { min-width: 4.25rem; max-width: 5.5rem; min-height: 44px; font-size: 13px; background: var(--background); color: var(--color); border: 1px solid var(--control-border); border-radius: 10px; --padding-start: 0.6rem; --padding-end: 0.4rem; --padding-top: 0.35rem; --padding-bottom: 0.35rem; }
/* A select the page adds in the `filters` (or `toolbar`) slot: boxed like the two above and as wide as the option it
   shows. Ionic's select fills its box, so a fixed cap cut a longer option («Todos los tipos») even with room to spare. */
.data-table__bar-main > :slotted(ion-select) { width: auto; min-width: 6.5rem; max-width: 16rem; min-height: 44px; font-size: 13px; background: var(--background); color: var(--color); border: 1px solid var(--control-border); border-radius: 10px; --padding-start: 0.6rem; --padding-end: 0.4rem; --padding-top: 0.3rem; --padding-bottom: 0.3rem; }

/* The funnel of the filters panel: a 44px tool button, solid while filtering, with the count of
   filtered columns. */
.data-table__filter-button { position: relative; --padding-start: 0; --padding-end: 0; --border-radius: 10px; width: 44px; height: 44px; margin: 0; --overflow: visible; }
.data-table__filter-button .data-table__filter-count { position: absolute; top: -5px; right: -5px; min-width: 16px; height: 16px; padding: 0 3px; border-radius: 999px; background: var(--primary); color: var(--primary-contrast); font-size: 10px; font-weight: 700; line-height: 16px; text-align: center; pointer-events: none; }

@media (pointer: coarse), (max-width: 834px) {
  .data-table__filter-button { width: 44px; height: 44px; }
  .data-table__add-button { min-height: 44px; }
}
</style>

<style>
/* Unscoped on purpose: these rules must stay WEAK, so that Ionic's own scoped searchbar classes
   (`.sc-ion-searchbar-ios-h`, 0,1,0) beat them on every property both set: the box keeps Ionic's
   12px padding and its grey field. A scoped copy would carry Vue's attribute
   and win. `:where()` limits them to the table. */
:where(.data-table__search) ion-searchbar { --background: var(--background); --border-radius: 10px; padding: 0; min-height: 44px; }
:where(.data-table__search) ion-searchbar.ion-no-border { --box-shadow: none; }
/* Focused, the field shows it: the theme's accent ring and a soft halo of the same colour.
   After the rule above, which has the same weight. Ionic's own `--box-shadow: none` is lighter. */
:where(.data-table__search) ion-searchbar:focus-within, :where(.data-table__search) ion-searchbar.searchbar-has-focus { --box-shadow: var(--ep-ring-accent), 0 0 0 3px color-mix(in srgb, var(--ion-color-primary, #0091ce) 25%, transparent); }
/* Ionic's inner input and clear button keep the browser's own line height, font and cursor, which
   normalize.css and Tailwind's preflight would change. */
:where(.data-table__search) .searchbar-input { line-height: normal; }
:where(.data-table__search) .searchbar-clear-button { font: revert; cursor: revert; }
</style>
