// The rows that left the list while the person was looking at it: deleted here or on another device, or no longer what
// the filter asks for. A row out of sight is not gone: another page or another search shows other rows, and a new row
// pushes the last one to the next page. So a row is gone only when the same view comes back without it and with fewer
// rows in all.
import { watch } from 'vue';

import { sameRecords } from './model';

export interface GoneRowsSource<T> {
  rows: () => readonly T[];
  /** Rows of the whole list, on screen or not. */
  total: () => number;
  /** What the rows on screen answer to: the page, the search, the filters… */
  view: () => string;
  /** The rows are being read or could not be: what is there says nothing of the list. */
  waiting: () => boolean;
  keyOf: (row: T) => string;
  gone: (keys: string[]) => void;
}

export function useGoneRows<T>(source: GoneRowsSource<T>): void {
  const now = () => ({ rows: source.rows(), total: source.total(), view: source.view() });
  let last = now();
  let waited = source.waiting();

  // After the render: the search and the filters the page hands over reach the table's own state in the same turn.
  const look = (): void => {
    if (source.waiting()) {
      waited = true;
      return;
    }
    const next = now();
    // Another view was asked for and its rows have not come: these are still the ones of the view before.
    if (next.view !== last.view && !waited && sameRecords(last.rows, next.rows, source.keyOf)) return;
    const before = last;
    last = next;
    waited = false;
    if (next.view !== before.view || next.total >= before.total) return;
    const left = new Set(next.rows.map(source.keyOf));
    const gone = before.rows.map(source.keyOf).filter((key) => !left.has(key));
    if (gone.length > 0) source.gone(gone);
  };
  watch([source.rows, source.total, source.view, source.waiting], look, { flush: 'post' });
}
