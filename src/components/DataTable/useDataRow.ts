import { ref, watch } from 'vue';

import type { DataTableAction, DataTableActionCell, DataTableColumn, DataTableToggleEvent } from './types';

/** What a data row of the table takes. */
export interface DataRowProps<T> {
  row: T;
  rows?: T[];
  rowId: string;
  actions: DataTableActionCell<T>;
  selectable?: boolean;
  selected?: boolean;
  clickable?: boolean;
  hasActions?: boolean;
  selectLabel?: string;
  moreLabel?: string;
  testid?: string;
}

export const DATA_ROW_DEFAULTS = {
  rows: undefined,
  selectable: false,
  selected: false,
  clickable: false,
  hasActions: false,
  selectLabel: 'Select',
  moreLabel: 'More actions',
  testid: undefined,
};

export type DataRowEmits<T> = {
  open: [row: T];
  select: [key: string];
  action: [payload: { action: DataTableAction<T>; row: T }];
  menu: [event: Event, row: T];
  toggle: [payload: DataTableToggleEvent<T>];
};

/** What answers for itself inside a cell, so using it never opens the row. */
const OWN_ANSWER = 'a, button, input, img, ion-button, ion-checkbox, ion-toggle';
/** A part of a cell that left the screen because it did not fit (a label, the second figure, a long date). */
const GAVE_WAY = '.data-table__gave-way';

const answersItself = (event: Event): boolean => event.target instanceof Element && event.target.closest(OWN_ANSWER) !== null;

/**
 * How a data row answers the person: a clickable one opens on a click, Enter or Space, except on a control or a
 * picture of its cells; on one that is not, a touch on a clipped text unfolds it in place, until the row or the page
 * changes.
 */
export function useDataRow<T extends object>(
  props: Readonly<{ row: T; rows?: T[]; rowId: string; clickable: boolean }>,
  onOpen: (row: T) => void,
) {
  const unfolded = ref(new Set<string>());
  let pointerType = '';
  const cellId = (column: DataTableColumn<T>) => `${props.rowId}␟${column.key}`;
  const valueOf = (column: DataTableColumn<T>) => (props.row as Record<string, unknown>)[column.key];
  const isUnfolded = (column: DataTableColumn<T>) => unfolded.value.has(cellId(column));

  function open(event: Event): void {
    if (props.clickable && !answersItself(event)) onOpen(props.row);
  }
  function onKeydown(event: KeyboardEvent): void {
    if (!props.clickable || answersItself(event) || !['Enter', ' ', 'Spacebar'].includes(event.key)) return;
    event.preventDefault();
    onOpen(props.row);
  }
  function onPointerdown(event: PointerEvent): void {
    pointerType = event.pointerType;
  }
  function onCellTap(event: MouseEvent, column: DataTableColumn<T>): void {
    const span = event.currentTarget as HTMLElement;
    const cut = span.scrollWidth > span.clientWidth || span.querySelector(GAVE_WAY) !== null;
    if (props.clickable || pointerType !== 'touch' || !cut) return;
    unfolded.value = new Set(unfolded.value).add(cellId(column));
  }
  watch(() => [props.row, props.rows], () => { unfolded.value = new Set(); });

  return { valueOf, isUnfolded, open, onKeydown, onPointerdown, onCellTap };
}
