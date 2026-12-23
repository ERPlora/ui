import { computed, type ComputedRef, onBeforeUnmount, reactive, type Ref, ref, watch } from 'vue';

import { identityMinWidthPx, isPlainText, keepsTextWhole, minWidthPx } from './cellTypes';
import { type ColumnFit, type ColumnFitInput, type ColumnPlacement, type FitColumn, fitColumns } from './columnFit';
import { columnWidths, tightColumns } from './columnWidths';
import { type ActionsWidths, MIN_ACTIONS_CELL_PX } from './rowActions';
import type { DataTableColumn } from './types';
import { useActionsWidth } from './useActionsWidth';
import { useColumnsWidth } from './useColumnsWidth';
import { usePhoneWidth } from './useMediaQuery';

/** The cell of the arrow that opens a row: one 44px button. */
export const EXPAND_CELL_PX = 44;
const FALLBACK_REM_PX = 16;
/** The widest a data column grows to show its content before the first column grows: a long text stops here. */
const DATA_COLUMN_MAX_REM = 20;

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

/** A data column as the fit weighs it: its minimum, never less than the widest word of its cells on screen (`wordPx`),
 *  which in a column that keeps its text whole is its widest text, a plain text up to the widest a column grows; beside
 *  the name, that column keeps its own minimum. */
function fitColumn<T>(column: DataTableColumn<T>, wordPx: number, remPx: number): FitColumn {
  const ownMinPx = minWidthPx(column, false, remPx);
  const textPx = isPlainText(column) ? Math.min(wordPx, DATA_COLUMN_MAX_REM * remPx) : wordPx;
  return { key: column.key, priority: column.priority, minWidthPx: Math.max(ownMinPx, textPx), ...(keepsTextWhole(column) ? { ownMinPx } : {}) };
}

/** The columns that fit beside `fixedPx`, and beside the arrow too once some column goes under the row. */
function fitWithArrow(input: Omit<ColumnFitInput, 'fixedPx'>, fixedPx: number): ColumnFit {
  const bare = fitColumns({ ...input, fixedPx });
  return bare.hidden.length ? fitColumns({ ...input, fixedPx: fixedPx + EXPAND_CELL_PX }) : bare;
}

/** What the name keeps beside `fixedPx` (the row actions among them), the arrow if a column goes under the row, and
 *  the columns `fit` leaves in the table. */
function nameRoomPx(input: Omit<ColumnFitInput, 'fixedPx'>, fit: ColumnFit, fixedPx: number): number {
  const others = input.columns.filter((column, index) => index > 0 && fit.shown.includes(column.key));
  const arrowPx = fit.hidden.length ? EXPAND_CELL_PX : 0;
  return others.reduce((left, column) => left - column.minWidthPx, input.availablePx - fixedPx - arrowPx);
}

/** The row actions cell with its buttons and folded: what the rows measured in each state once painted in it, the
 *  estimate until then, and never less than its «⋮», whether or not a row on screen shows an action. A measurement
 *  counts for the state the rows showed when it was taken, and only while the rows on screen keep the same buttons:
 *  a row that gains or loses one starts again from the estimate. `measure` takes one of the cells as painted now. */
function useActionsWidths<T>(source: ColumnFitSource<T>, shownFolded: Ref<boolean>): { widths: ComputedRef<ActionsWidths>; measure: () => void } {
  const estimate = computed(() => source.actions?.() ?? null);
  const painted = reactive<ActionsWidths>({ buttons: 0, folded: 0 });
  watch([() => estimate.value?.buttons, () => estimate.value?.folded], () => Object.assign(painted, { buttons: 0, folded: 0 }), { flush: 'sync' });
  const measure = useActionsWidth(source.box, (px) => {
    if (px > 0) painted[shownFolded.value ? 'folded' : 'buttons'] = px;
  });
  const widths = computed(() => {
    if (!estimate.value) return { buttons: 0, folded: 0 };
    const { buttons, folded } = estimate.value;
    const atLeastMenu = (px: number): number => Math.max(MIN_ACTIONS_CELL_PX, px);
    return { buttons: atLeastMenu(painted.buttons || buttons), folded: atLeastMenu(painted.folded || folded) };
  });
  return { widths, measure };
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

interface WidthsSource {
  /** What each column's content needs on one line, by column key. */
  needs: Ref<Readonly<Record<string, number>>>;
  /** The same without its header. */
  cellNeeds: Ref<Readonly<Record<string, number>>>;
  /** What its widest word needs, were its text to go over several lines. */
  wrappedNeeds: Ref<Readonly<Record<string, number>>>;
  /** The box's width; 0 while it is not laid out. */
  width: Ref<number>;
  rem: Ref<number>;
  fitInput: ComputedRef<Omit<ColumnFitInput, 'fixedPx'>>;
  fit: ComputedRef<ColumnFit>;
  /** The cells that are not data columns, the expand arrow aside. */
  fixedPx: () => number;
  /** The first column is the record's identity. */
  identity: () => boolean;
  /** The keys of the columns of plain text. */
  texts: () => ReadonlySet<string>;
}

/** Each column's minimum in the table: the fit's, the name's with room for its widest word while the columns in the
 *  table leave it (a word that does not fit beside them breaks anyway, so it keeps nothing from them). The last column
 *  beside the name stays with its own minimum (`fitColumns`). A text there breaks between words, so it leaves the name
 *  its word, asks for no more than the name leaves and takes what the name does not use, as any column does
 *  (`columnWidths`); only its own widest word (a tax ID) stays whole at the name's expense, up to half of the row. A
 *  figure, short, takes its whole width and the name gives up the rest. */
function minimumsOf(source: WidthsSource, availablePx: number): Map<string, number> {
  const { columns, identityWordPx = 0 } = source.fitInput.value;
  const minimums = new Map(columns.map((column) => [column.key, column.minWidthPx]));
  const [name, ...shown] = source.fit.value.shown;
  const last = columns.find((column) => shown.length === 1 && column.key === shown[0] && source.texts().has(column.key));
  const lastWordPx = source.wrappedNeeds.value[last?.key ?? ''] ?? 0;
  const lastOwnPx = Math.max(last?.ownMinPx ?? 0, lastWordPx <= availablePx / 2 ? lastWordPx : 0);
  const shownPx = last ? lastOwnPx : shown.reduce((sum, key) => sum + (minimums.get(key) ?? 0), 0);
  const nameMin = minimums.get(name) ?? 0;
  if (identityWordPx + shownPx <= availablePx) minimums.set(name, Math.max(nameMin, identityWordPx));
  if (last) minimums.set(last.key, Math.max(lastOwnPx, Math.min(last.minWidthPx, availablePx - (minimums.get(name) ?? 0))));
  return minimums;
}

/** How wide each column in the table but the first is, from what its cells measure (`widths`), and which ones are
 *  narrower than their widest cell (`tight`); both empty while the box is not laid out. The columns in the table stay
 *  what the minimum widths decide, so measuring never moves a column in or out. */
function useColumnWidths(source: WidthsSource): { widths: ComputedRef<Record<string, number>>; tight: ComputedRef<ReadonlySet<string>> } {
  const availablePx = computed(() => source.width.value - source.fixedPx() - (source.fit.value.hidden.length ? EXPAND_CELL_PX : 0));
  const widths = computed(() => {
    if (source.width.value <= 0) return {};
    const minimums = minimumsOf(source, availablePx.value);
    return columnWidths({
      availablePx: availablePx.value,
      columns: source.fit.value.shown.map((key, index) => ({
        key,
        minPx: minimums.get(key) ?? 0,
        needPx: source.needs.value[key] ?? 0,
        maxPx: index === 0 ? undefined : DATA_COLUMN_MAX_REM * source.rem.value,
      })),
      firstTakesRest: source.identity(),
    });
  });
  const tight = computed(
    () =>
      new Set(
        source.width.value > 0
          ? tightColumns({ availablePx: availablePx.value, shown: source.fit.value.shown, widths: widths.value, needs: source.cellNeeds.value })
          : [],
      ),
  );
  return { widths, tight };
}

/** Which columns the table paints and which go under the row, from the width of its box. A box that is not laid
 *  out yet (0 px) hides nothing on its own. The row actions take the room the widest row on screen measures; at any
 *  width their buttons, but the pinned ones, fold into «⋮» in every row when that lets one more data column into the
 *  table, so a row gaining a button never pushes a column out, or when beside them a word of the name would break. On a phone the name keeps less room. No column keeps
 *  less than the widest word of its cells on screen needs, nor one aligned to the right less than its widest figure: a
 *  less important column leaves before a word breaks or a figure is cut, but a word of the name never sends away the
 *  last column beside it: there the word breaks (`nameWordBreaks`). Each data column is as wide as its content within
 *  its limits (`widths`); one that stays narrower is `tight`. */
export function useColumnFit<T>(source: ColumnFitSource<T>) {
  const { width, rem } = useBoxWidth(source.box);
  const phone = usePhoneWidth();
  const { measured: needs, cells: cellNeeds, words, wrapped: wrappedNeeds } = useColumnsWidth(source.box);
  const shownFolded = ref(false);
  const { widths: actionsWidths, measure: measureActions } = useActionsWidths(source, shownFolded);

  const fitInput = computed(() => ({
    availablePx: width.value > 0 ? width.value : Number.POSITIVE_INFINITY,
    columns: source.columns().map(
      (column, index): FitColumn =>
        index === 0
          ? { key: column.key, priority: column.priority, minWidthPx: identityMinWidthPx(column, phone.value, rem.value) }
          : fitColumn(column, words.value[column.key] ?? 0, rem.value),
    ),
    choices: source.placements(),
    identityWordPx: words.value[source.columns()[0]?.key ?? ''] ?? 0,
  }));
  const fitAt = (actionsPx: number): ColumnFit => fitWithArrow(fitInput.value, source.fixedPx() + actionsPx);
  const wordBreaksBeside = (actionsPx: number): boolean =>
    nameRoomPx(fitInput.value, fitAt(actionsPx), source.fixedPx() + actionsPx) < (fitInput.value.identityWordPx ?? 0);
  const actionsFolded = computed(() => {
    const { buttons, folded } = actionsWidths.value;
    return wordBreaksBeside(buttons) || fitAt(folded).shown.length > fitAt(buttons).shown.length;
  });
  // Folding may paint the very same cells (a pinned button alone): nothing in the box changes to measure them again.
  watch(
    actionsFolded,
    (folded) => {
      shownFolded.value = folded;
      measureActions();
    },
    { flush: 'post' },
  );
  const actionsPx = computed(() => (actionsFolded.value ? actionsWidths.value.folded : actionsWidths.value.buttons));
  const fit = computed<ColumnFit>(() => fitAt(actionsPx.value));
  const nameWordBreaks = computed(() => wordBreaksBeside(actionsPx.value));
  const { widths, tight } = useColumnWidths({
    needs,
    cellNeeds,
    wrappedNeeds,
    width,
    rem,
    fitInput,
    fit,
    fixedPx: () => source.fixedPx() + actionsPx.value,
    identity: () => Boolean(source.columns()[0]?.identity),
    texts: () => new Set(source.columns().filter(isPlainText).map((column) => column.key)),
  });

  return { fit, actionsPx, actionsFolded, nameWordBreaks, widths, tight };
}
