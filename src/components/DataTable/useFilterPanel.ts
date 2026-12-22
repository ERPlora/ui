import { computed, nextTick, type Ref, ref, watch } from 'vue';

import { useSystemBack } from '../../shell/system-back';
import type { DataTableColumn, DataTableFilters } from './types';
import { useDoubleTapShield } from './useDoubleTapShield';
import { useFilterSheet } from './useFilterSheet';

export interface FilterPanelSource<T extends object> {
  /** The table's root element (`.data-table`): the drawer and the funnel are found inside it. */
  root: Ref<HTMLElement | null>;
  /** Every filter, as a column (`useColumnFilters`). */
  filterColumns: () => DataTableColumn<T>[];
  setFilters: (filters: DataTableFilters) => void;
  /** The open panel has its own step in the address (`modal=filters`), which the browser's Back undoes. */
  inAddress: () => boolean;
}

/** The filters panel behind the toolbar's funnel: whether it is open, and the focus going into it and back to the
 *  funnel. */
export function useFilterPanel<T extends object>(source: FilterPanelSource<T>) {
  const filterPanelOpen = ref(false);
  const showFunnel = computed(() => source.filterColumns().length > 0);
  // Below 834 px the panel is a sheet over the content area: where that area begins and ends.
  const { sheet: panelIsSheet } = useFilterSheet(() => source.root.value, () => filterPanelOpen.value);
  // Opening or closing it moves the list under the finger: the second tap of a double tap must not land there.
  useDoubleTapShield(() => filterPanelOpen.value);
  const panel = () => source.root.value?.querySelector<HTMLElement>(':scope > .data-table__surface > .data-table__drawer');

  function openFilterPanel(): void {
    filterPanelOpen.value = true;
    void nextTick(() => panel()?.focus());
  }
  /** Closes the panel (its draft is dropped) and gives the focus back to the funnel. */
  function closeFilterPanel(): void {
    if (!filterPanelOpen.value) return;
    filterPanelOpen.value = false;
    void nextTick(() => {
      const funnel = source.root.value?.querySelector<HTMLElement>('.data-table__filter-button');
      // An ion-button does not delegate its focus: its native button takes it.
      (funnel?.shadowRoot?.querySelector<HTMLElement>('button') ?? funnel)?.focus();
    });
  }
  // Android's Back closes it as it closes the «Visible columns» window: the address then loses only its `modal=filters`.
  useSystemBack(filterPanelOpen, closeFilterPanel, { browser: () => !source.inAddress() });
  function toggleFilterPanel(): void {
    if (filterPanelOpen.value) closeFilterPanel();
    else openFilterPanel();
  }
  /** «Apply» of the panel: its draft applied, and the panel closed. */
  function applyFilterPanel(draft: DataTableFilters): void {
    source.setFilters(draft);
    closeFilterPanel();
  }
  // Its columns stopped declaring filters: nothing left to show (what was applied stays).
  watch(showFunnel, (shown) => {
    if (!shown) filterPanelOpen.value = false;
  });

  return { filterPanelOpen, showFunnel, panelIsSheet, openFilterPanel, closeFilterPanel, toggleFilterPanel, applyFilterPanel };
}
