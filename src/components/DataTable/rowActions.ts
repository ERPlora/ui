import { pageLabel } from './labels';
import type { DataTableAction, DataTableActionCell } from './types';

/** The most buttons a row shows; whatever else applies to the row is in its «⋮». */
export const MAX_ROW_BUTTONS = 2;

/** A row: up to `maxInline` buttons (never more than two), pinned ones first in line, the rest in «⋮». The table
 *  gives up columns for width, never these. `title` names them. */
export function listRowActions<T>(
  actions: readonly DataTableAction<T>[],
  row: T,
  fit: { maxInline: number; title?: string | number },
): DataTableActionCell<T> {
  const visible = namedFor(visibleActions(actions, row), fit.title);
  const room = Math.min(Math.max(0, fit.maxInline), MAX_ROW_BUTTONS);
  const inline = inlineActions(visible, room).slice(0, MAX_ROW_BUTTONS);
  return { items: inline.map((action) => ({ action })), menu: visible.filter((a) => !inline.includes(a)) };
}

/** Each action named for a screen reader with the row it affects, «Change role: Carlos Ruiz», from the row's title
 *  (its first column); an action that brings its own `ariaLabel` keeps it, and without a title the label stays the name. */
function namedFor<T>(actions: DataTableAction<T>[], title: string | number | undefined): DataTableAction<T>[] {
  const name = String(title ?? '').trim();
  if (!name) return actions;
  return actions.map((action) =>
    action.ariaLabel ? action : { ...action, ariaLabel: (row: T) => pageLabel('rowAction', { action: actionLabel(action, row), name }) },
  );
}

export function visibleActions<T>(actions: readonly DataTableAction<T>[], row: T): DataTableAction<T>[] {
  return actions.filter((a) => a.hidden?.(row) !== true);
}

export function iconWithLabel<T>(action: DataTableAction<T>): boolean {
  return !!action.icon && action.showLabel === true;
}

/** The actions that keep a button, in their order. A `menuOnly` one never does; a `pinned` one always does (and
 *  takes one of the `maxInline` places first). */
export function inlineActions<T>(actions: readonly DataTableAction<T>[], maxInline: number): DataTableAction<T>[] {
  const candidates = actions.filter((a) => a.menuOnly !== true);
  let room = Math.max(0, maxInline - candidates.filter((a) => a.pinned === true).length);
  return candidates.filter((a) => a.pinned === true || room-- > 0);
}

/** A row button is a 44px target; one that paints its text has room for a short label until the cell is measured.
 *  The cell keeps 8px of padding before its buttons and none after them. */
const BUTTON_PX = 44;
const LABELLED_BUTTON_PX = 112;
const BUTTON_GAP_PX = 4;
const ACTIONS_CELL_PAD_PX = 8;
/** A table that declares row actions always keeps their cell, never narrower than its «⋮». */
export const MIN_ACTIONS_CELL_PX = BUTTON_PX + ACTIONS_CELL_PAD_PX;

/** The width of the row actions cell, as estimated before it is painted and measured: the buttons of the row that
 *  shows most, its «⋮» and `extraButtons` of the page's own (`row-actions`), side by side. */
export function actionsCellPx<T>(cells: readonly DataTableActionCell<T>[], extraButtons = 0): number {
  let widest = 0;
  for (const cell of cells.length ? cells : [{ items: [], menu: [] }]) {
    const widths = cell.items.map(({ action }) => (action.icon && !iconWithLabel(action) ? BUTTON_PX : LABELLED_BUTTON_PX));
    const buttons = [...widths, ...Array<number>((cell.menu.length ? 1 : 0) + extraButtons).fill(BUTTON_PX)];
    const width = buttons.reduce((sum, each) => sum + each, 0) + BUTTON_GAP_PX * Math.max(0, buttons.length - 1);
    widest = Math.max(widest, width);
  }
  return widest ? widest + ACTIONS_CELL_PAD_PX : 0;
}

/** The row actions cell, estimated: with the buttons the rows show, and folded into «⋮» (only the pinned keep one). */
export interface ActionsWidths {
  buttons: number;
  folded: number;
}

export function actionsCellWidths<T>(
  actions: readonly DataTableAction<T>[],
  rows: readonly T[],
  fit: { maxInline: number; extraButtons: number },
): ActionsWidths {
  const widthAt = (maxInline: number) =>
    actionsCellPx(
      rows.map((row) => listRowActions(actions, row, { maxInline })),
      fit.extraButtons,
    );
  return { buttons: widthAt(fit.maxInline), folded: widthAt(0) };
}

export function actionLabel<T>(action: DataTableAction<T>, row: T): string {
  return typeof action.label === 'function' ? action.label(row) : action.label;
}

/** Ionic 8 default palette, the last fallback when the theme does not define the token. */
const DEFAULT_HEX: Record<string, string> = {
  primary: '#0054e9',
  secondary: '#0163aa',
  tertiary: '#6030ff',
  success: '#2dd55b',
  danger: '#c5000f',
  light: '#f4f5f8',
  medium: '#636469',
  dark: '#222428',
};

/** A theme colour name: lowercase, digits and dashes. Anything else is refused (it goes into CSS). */
const TONE_NAME = /^[a-z][a-z0-9-]*$/;

/** The colour a tone writes with. The yellow of the warnings does not read as text: it has a text colour of its own. */
function toneInk(tone: string): string {
  if (tone === 'warning') return 'var(--ep-warning-text, #7a4f00)';
  const hex = DEFAULT_HEX[tone];
  return `var(--ion-color-${tone}${hex ? `, ${hex}` : ''})`;
}

/** Inline style that paints a control with a theme tone: `clear` for an `ion-button`
 *  `fill="clear"` (its `--color`), `text` for an `ion-icon`/`ion-label` (`color`). Inline, because
 *  the row menu popover is teleported out of the table. `undefined` for an empty or unsafe tone. */
export function toneStyle(tone: string | undefined, variant: 'clear' | 'text'): string | undefined {
  if (!tone || !TONE_NAME.test(tone)) return undefined;
  const value = toneInk(tone);
  return variant === 'clear' ? `--color: ${value};` : `color: ${value};`;
}
