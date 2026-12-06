import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { minWidthPx } from './cellTypes';
import { type ColumnFit, type ColumnPlacement, type FitColumn, fitColumns } from './columnFit';
import type { DataTableColumn } from './types';

/** The cell of the arrow that opens a row: one 44px button. */
export const EXPAND_CELL_PX = 44;
const FALLBACK_REM_PX = 16;

export interface ColumnFitSource<T> {
  /** The box the rows have; its width decides which columns fit. */
  box: () => HTMLElement | null;
  /** Every column, the identity first. */
  columns: () => readonly DataTableColumn<T>[];
  placements: () => Readonly<Record<string, ColumnPlacement>>;
  /** The cells that are not data columns, but for the expand arrow: the checkbox and the row actions, in px. */
  fixedPx: () => number;
}

/** The root font size in px: `rem` follows the interface size the person picked. */
function remPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || FALLBACK_REM_PX;
}

/** Which columns the table paints and which go under the row, from the width of its box. The width is
 *  `clientWidth`, in CSS px like `rem`, never `getBoundingClientRect`, which a zoomed interface scales. A box that
 *  is not laid out yet (0 px) hides nothing on its own; a `ResizeObserver` measures it again. */
export function useColumnFit<T>(source: ColumnFitSource<T>) {
  const width = ref(0);
  const rem = ref(FALLBACK_REM_PX);
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);

  function measure(): void {
    width.value = source.box()?.clientWidth ?? 0;
    rem.value = remPx();
  }
  watch(
    source.box,
    (box) => {
      observer?.disconnect();
      if (box) observer?.observe(box);
      measure();
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => observer?.disconnect());

  const fitInput = computed(() => ({
    availablePx: width.value > 0 ? width.value : Number.POSITIVE_INFINITY,
    columns: source.columns().map(
      (column, index): FitColumn => ({
        key: column.key,
        priority: column.priority,
        minWidthPx: minWidthPx(column, index === 0, rem.value),
      }),
    ),
    choices: source.placements(),
  }));
  const fit = computed<ColumnFit>(() => {
    const bare = fitColumns({ ...fitInput.value, fixedPx: source.fixedPx() });
    return bare.hidden.length ? fitColumns({ ...fitInput.value, fixedPx: source.fixedPx() + EXPAND_CELL_PX }) : bare;
  });

  return { fit };
}
