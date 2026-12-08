// `@erplora/ui/testing/data-table`: what the test of a page needs to read its DataTable (the columns in the table,
// a row's cells, what waits under a row) and to press the row actions, wherever they are on screen (a button, or
// inside «⋮», which Ionic presents only in a real browser); and to lay the table out as wide as on a screen
// (`layOutBox`, `resize`); and to use its list tools (`downloadList`, `importFile`). The Ionic stand-ins a page mounts
// with are in `@erplora/ui/testing/ionic`.
import type { VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';

import DataTable from '../components/DataTable/DataTable.vue';
import DataTableChildRow from '../components/DataTable/DataTableChildRow.vue';
import DataTableRow from '../components/DataTable/DataTableRow.vue';
import DataTableRowActions from '../components/DataTable/DataTableRowActions.vue';
import type { DataTableAction, DataTableActionCell } from '../components/DataTable/types';

export { clearLayout, layOutBox, mockResizeObserver, resize, ResizeObserverMock } from './dataTableLayout';
export { downloadList, importFile, listQueryOf, offeredListTools, provideListTools } from './dataTableTools';

type Cell = { items: DataTableActionCell<object>['items']; menu: DataTableAction<object>[]; row: object };
type Found = { wrapper: VueWrapper; cell: Cell };

function actionsOf(wrapper: VueWrapper, rowId: string): Found | undefined {
  const found = wrapper
    .findAllComponents(DataTableRowActions)
    .find((c) => (c.props() as unknown as { rowId: string }).rowId === rowId);
  return found ? { wrapper: found as VueWrapper, cell: found.props() as unknown as Cell } : undefined;
}

/** The ids of the actions a row offers: its buttons, then what its «⋮» holds. */
export function offeredRowActions(wrapper: VueWrapper, rowId: string): string[] {
  const found = actionsOf(wrapper, rowId);
  if (!found) return [];
  return [...found.cell.items.map((slot) => slot.action.id), ...found.cell.menu.map((action) => action.id)];
}

/** Presses a row action: its button as the person would, or the item of «⋮» as the menu would. */
export async function pressRowAction(wrapper: VueWrapper, rowId: string, actionId: string): Promise<void> {
  const found = actionsOf(wrapper, rowId);
  const index = found?.cell.items.findIndex((slot) => slot.action.id === actionId) ?? -1;
  if (found && index >= 0) {
    await found.wrapper.findAll('ion-button')[index].trigger('click');
    return;
  }
  const action = found?.cell.menu.find((each) => each.id === actionId);
  if (!found || !action) throw new Error(`${rowId} offers no «${actionId}»`);
  const row = found.cell.row;
  if (action.loading?.(row) === true || action.disabled?.(row) === true) return;
  wrapper.findComponent(DataTable).vm.$emit('action', { actionId, row });
  await nextTick();
}

const textOf = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const DATA_HEADERS = '.data-table__table > thead th.data-table__cell--header:not(.data-table__cell--expand):not(.data-table__cell--actions)';

/** The headers of the columns in the table, by their text: the arrow's «+N» and the actions are not columns. */
export function columnHeaders(wrapper: VueWrapper): string[] {
  return [...wrapper.element.querySelectorAll(DATA_HEADERS)].map(textOf);
}

function rowOf(wrapper: VueWrapper, rowId: string): VueWrapper | undefined {
  return wrapper.findAllComponents(DataTableRow).find((c) => (c.props() as unknown as { rowId: string }).rowId === rowId) as VueWrapper | undefined;
}

/** The texts of a row's cells in the table, its first column first. */
export function rowCells(wrapper: VueWrapper, rowId: string): string[] {
  const row = rowOf(wrapper, rowId);
  if (!row) return [];
  return [...row.element.querySelectorAll(':scope > th, :scope > td.data-table__cell:not(.data-table__cell--expand):not(.data-table__cell--actions)')].map(textOf);
}

/** Opens a row under itself, as its arrow does, and gives what it shows: each label with its text. */
export async function openRow(wrapper: VueWrapper, rowId: string): Promise<Record<string, string>> {
  const arrow = rowOf(wrapper, rowId)?.find('.data-table__expand');
  if (!arrow?.exists()) throw new Error(`${rowId} has nothing under it`);
  if (arrow.attributes('aria-expanded') !== 'true') await arrow.trigger('click');
  const child = wrapper.findAllComponents(DataTableChildRow).find((c) => (c.props() as unknown as { rowId: string }).rowId === rowId);
  const fields = [...(child?.element.querySelectorAll('.data-table__field') ?? [])];
  return Object.fromEntries(fields.map((field) => [textOf(field.querySelector('dt')), textOf(field.querySelector('dd'))]));
}
