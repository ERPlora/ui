import { computed, type ComputedRef, onBeforeUnmount, reactive, type Ref, ref, watch } from 'vue';

import { identityMinWidthPx, minWidthPx } from './cellTypes';
import { type ColumnFit, type ColumnFitInput, type ColumnPlacement, type FitColumn, fitColumns } from './columnFit';
import type { ActionsWidths } from './rowActions';
import type { DataTableColumn } from './types';
import { useActionsWidth } from './useActionsWidth';
import { useIdentityWidth } from './useIdentityWidth';
import { usePhoneWidth } from './useMediaQuery';

/** The cell of the arrow that opens a row: one 44px button. */
export const EXPAND_CELL_PX = 44;
const FALLBACK_REM_PX = 16;

export interface ColumnFitSource<T> {
  /** The box the rows have; its width decides which columns fit. */
  box: () => HTMLElement | null;
  /** Every column, the identity first. */
  columns: () => readonly DataTableColumn<T>[];
  placements: () => Readonly<Record<string, ColumnPlacement>>;
  /** The cells that are not data columns, but for the expand arrow and the row actions, in px: the checkbox. */
  fixedPx: () => number;
  /** The row actions cell as estimated before it is painted, with the rows' buttons and folded into «⋮»; none for a
   *  table without row actions. Once painted, the cell is measured. */
  actions?: () => ActionsWidths | null;
}

/** The root font size in px: `rem` follows the interface size the person picked. */
function remPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || FALLBACK_REM_PX;
}

/** The columns that fit beside `fixedPx`, and beside the arrow too once some column goes under the row. */
function fitWithArrow(input: Omit<ColumnFitInput, 'fixedPx'>, fixedPx: number): ColumnFit {
  const bare = fitColumns({ ...input, fixedPx });
  return bare.hidden.length ? fitColumns({ ...input, fixedPx: fixedPx + EXPAND_CELL_PX }) : bare;
}

/** The row actions cell with its buttons and folded: what the rows measured in each state once painted in it, the
 *  estimate until then. A measurement counts for the state the rows showed when it was taken. */
function useActionsWidths<T>(source: ColumnFitSource<T>, shownFolded: Ref<boolean>): ComputedRef<ActionsWidths> {
  const { measured } = useActionsWidth(source.box);
  const painted = reactive<ActionsWidths>({ buttons: 0, folded: 0 });
  watch(
    measured,
    (px) => {
      if (px > 0) painted[shownFolded.value ? 'folded' : 'buttons'] = px;
    },
    { flush: 'sync' },
  );
  return computed(() => {
    const estimate = source.actions?.();
    if (!estimate) return { buttons: 0, folded: 0 };
    return { buttons: painted.buttons || estimate.buttons, folded: painted.folded || estimate.folded };
  });
}

/** The width of the box, in CSS px like `rem` (`clientWidth`, never `getBoundingClientRect`, which a zoomed interface
 *  scales), measured as it arrives and whenever a `ResizeObserver` says it changed; and the root font size. */
function useBoxWidth(box: () => HTMLElement | null) {
  const width = ref(0);
  const rem = ref(FALLBACK_REM_PX);
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
  function measure(): void {
    width.value = box()?.clientWidth ?? 0;
    rem.value = remPx();
  }
  watch(
    box,
    (el) => {
      observer?.disconnect();
      if (el) observer?.observe(el);
      measure();
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => observer?.disconnect());
  return { width, rem };
}

/** Which columns the table paints and which go under the row, from the width of its box. A box that is not laid
 *  out yet (0 px) hides nothing on its own. The row actions take the room they measure; on a phone their buttons
 *  fold into «⋮» when that lets one more data column into the table, and the name keeps less room. The name never
 *  keeps less than its widest word on screen needs: a data column leaves before a word of it breaks. */
export function useColumnFit<T>(source: ColumnFitSource<T>) {
  const { width, rem } = useBoxWidth(source.box);
  const phone = usePhoneWidth();
  const { measured: identityPx } = useIdentityWidth(source.box);
  const shownFolded = ref(false);
  const widths = useActionsWidths(source, shownFolded);

  const fitInput = computed(() => ({
    availablePx: width.value > 0 ? width.value : Number.POSITIVE_INFINITY,
    columns: source.columns().map(
      (column, index): FitColumn => ({
        key: column.key,
        priority: column.priority,
        minWidthPx: index === 0 ? Math.max(identityMinWidthPx(column, phone.value, rem.value), identityPx.value) : minWidthPx(column, false, rem.value),
      }),
    ),
    choices: source.placements(),
  }));
  const fitAt = (actionsPx: number): ColumnFit => fitWithArrow(fitInput.value, source.fixedPx() + actionsPx);
  const actionsFolded = computed(() => {
    const { buttons, folded } = widths.value;
    return phone.value && fitAt(folded).shown.length > fitAt(buttons).shown.length;
  });
  watch(actionsFolded, (folded) => (shownFolded.value = folded), { flush: 'post' });
  const actionsPx = computed(() => (actionsFolded.value ? widths.value.folded : widths.value.buttons));
  const fit = computed<ColumnFit>(() => fitAt(actionsPx.value));

  return { fit, actionsPx, actionsFolded };
}
