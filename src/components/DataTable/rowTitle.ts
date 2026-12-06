import { cellText } from './model';
import type { DataTableColumn } from './types';

/** The row's name: what its first column, the identity, paints. It names the row's actions («Edit: Carlos»). */
export function rowTitle<T extends object>(columns: readonly DataTableColumn<T>[], row: T): string {
  const identity = columns[0];
  return identity ? cellText(identity, row).trim() : '';
}
