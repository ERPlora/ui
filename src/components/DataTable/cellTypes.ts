import type { DataTableCellType, DataTableColumn } from './types';

/** The narrowest a column goes when it does not say: room for what never leaves it (a short text, a figure, a day in
 *  figures, a label beside its «+N», one 44px button); a day with its time then keeps the width it measures. */
const CELL_MIN_WIDTH: Record<DataTableCellType, string> = { text: '5.5rem', amount: '5.5rem', date: '5rem', dateTime: '5.5rem', tags: '8rem', actions: '2.75rem' };
/** The first column names the row: it keeps room for a name before any other column. On a phone the name gives up
 *  more of its room before a data column leaves. */
const IDENTITY_MIN_WIDTH = '8rem';
const PHONE_IDENTITY_MIN_WIDTH = '6rem';
/** The identity's icon tile and the gap after it (DataTableIdentity). */
const IDENTITY_ICON_PX = 44;
const IDENTITY_ICON_GAP_REM = 0.75;

const LENGTH = /^(\d+(?:\.\d+)?)(rem|px)$/;

export function cellMinWidth<T>(column: DataTableColumn<T>, identity: boolean): string {
  return column.minWidth ?? (identity ? IDENTITY_MIN_WIDTH : CELL_MIN_WIDTH[column.cellType ?? 'text']);
}

/** A `rem` or `px` length in CSS pixels; anything else is not read. */
export function lengthPx(length: string, remPx: number): number | undefined {
  const match = LENGTH.exec(length.trim());
  if (!match) return undefined;
  const size = Number(match[1]);
  return match[2] === 'rem' ? size * remPx : size;
}

/** `cellMinWidth` in CSS pixels; a length that cannot be read gives the default of the column's type. */
export function minWidthPx<T>(column: DataTableColumn<T>, identity: boolean, remPx: number): number {
  const fallback = cellMinWidth({ ...column, minWidth: undefined }, identity);
  return lengthPx(cellMinWidth(column, identity), remPx) ?? lengthPx(fallback, remPx) ?? 0;
}

/** The first column's minimum in CSS pixels: its own `minWidth`, or room for a name (less on a phone) beside the
 *  identity's icon when it paints one. */
export function identityMinWidthPx<T>(column: DataTableColumn<T>, phone: boolean, remPx: number): number {
  if (column.minWidth) return minWidthPx(column, true, remPx);
  const name = lengthPx(phone ? PHONE_IDENTITY_MIN_WIDTH : IDENTITY_MIN_WIDTH, remPx) ?? 0;
  return name + (column.identity ? IDENTITY_ICON_PX + IDENTITY_ICON_GAP_REM * remPx : 0);
}

/** A figure, in a column aligned to the right, or a day with its time: short, so beside the name it keeps its place and
 *  the name gives up the room it asks for. */
export function isFigure<T>(column: DataTableColumn<T>): boolean {
  return column.align === 'right' || column.cellType === 'dateTime';
}

/** A column that paints its value as one line of text: not a figure, and no slot, tags, switch or identity of its own,
 *  nor a type that shortens it instead (a day, an amount). */
export function isPlainText<T>(column: DataTableColumn<T>): boolean {
  return !isFigure(column) && !column.cell && !column.identity && !column.toggle && (column.cellType ?? 'text') === 'text';
}

/** A column whose text is never cut, by «…» or not, since a tablet shows no title to read it whole: a figure, a day with
 *  its time or a plain text. It keeps the width of its widest text, and a less important column leaves first, to be
 *  read whole under the row. Only a text longer than a column grows (a description, a message) is shortened, as a mail
 *  list shortens its preview; one beside the name with no room left even so, as on a phone, breaks between words. */
export function keepsTextWhole<T>(column: DataTableColumn<T>): boolean {
  return isFigure(column) || isPlainText(column);
}

export function stopsRowOpen<T>(column: DataTableColumn<T>): boolean {
  return column.cellType === 'actions';
}
