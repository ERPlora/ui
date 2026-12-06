import type { DataTableCellType, DataTableColumn } from './types';

/** The narrowest a column goes when it does not say: a short text, or one 44px button. */
const CELL_MIN_WIDTH: Record<DataTableCellType, string> = { text: '5.5rem', actions: '2.75rem' };
/** The first column names the row: it keeps room for a name before any other column. */
const IDENTITY_MIN_WIDTH = '8rem';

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

export function stopsRowOpen<T>(column: DataTableColumn<T>): boolean {
  return column.cellType === 'actions';
}
