import { inject, type InjectionKey } from 'vue';

/** The toolbar's folded menu of a table on a phone, as the project's pieces listed in it see it. */
export interface TableToolMenu {
  /** Closes the menu and runs `action` once it has gone: a panel opened while the menu plays its way out loses the
   *  keyboard to the menu's focus trap. */
  closeThen(action: () => void): void;
}

export const TABLE_TOOL_MENU_KEY: InjectionKey<TableToolMenu> = Symbol('erplora.data-table.tool-menu');

/** The menu a piece of the toolbar is listed in, where it paints itself as a row (`ion-item`) with its icon and its
 *  label; undefined in the toolbar itself, where it paints an icon-only button. */
export function useTableToolMenu(): TableToolMenu | undefined {
  return inject(TABLE_TOOL_MENU_KEY, undefined);
}
