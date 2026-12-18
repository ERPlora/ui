import { computed, nextTick, onBeforeUnmount, type Ref, ref, watch } from 'vue';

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
}

/** What Ionic sends on the window once the on-screen keyboard has closed. */
const KEYBOARD_CLOSED = 'ionKeyboardDidHide';

/** While a box has the cursor on a phone or a tablet, Ionic keeps room for the on-screen keyboard under the page, and
 *  gives it back only when the box lets the cursor go. Android's own button closes the keyboard and leaves the cursor
 *  in the box: while `open`, a box of `panel` lets it go then, or the room stays and the panel's footer, stuck to the
 *  bottom of the screen, stays over the boxes where the keyboard was. */
function useKeyboardRelease(panel: () => HTMLElement | null | undefined, open: Ref<boolean>): void {
  function release(): void {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && panel()?.contains(focused)) focused.blur();
  }
  const stop = () => window.removeEventListener(KEYBOARD_CLOSED, release);
  watch(open, (now) => {
    if (now) window.addEventListener(KEYBOARD_CLOSED, release);
    else stop();
  });
  onBeforeUnmount(stop);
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
  useKeyboardRelease(panel, filterPanelOpen);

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
  useSystemBack(filterPanelOpen, closeFilterPanel);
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
