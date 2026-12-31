import { computed, type ComputedRef, shallowRef } from 'vue';

import { watchCells } from './useCellsWidth';
import { MEASURING, wordCellNeed } from './useColumnsWidth';

/** The part of a crowded row its first column keeps, so the columns after it show something of each value. */
const CROWDED_FIRST = 0.16;

export interface PreviewWidthsInput {
  /** The row's width, in CSS px; 0 while it is not laid out. */
  availablePx: number;
  /** What each column's cell needs so that no word in it breaks (`wordCellNeed`), in CSS px. */
  needs: readonly number[];
  /** More columns than the row shows at ease: smaller type, and the first column a smaller part. */
  crowded: boolean;
}

/** The width of each column of the preview of the first row: none, so the columns share the row evenly (the first one,
 *  16% of a crowded row), or what its widest word needs where that is more than its part, so no word breaks inside;
 *  the columns with none share what it leaves. PURE. */
export function previewWidths({ availablePx, needs, crowded }: PreviewWidthsInput): (string | undefined)[] {
  const firstPart = crowded ? CROWDED_FIRST : 1 / needs.length;
  const partPx = (index: number) => availablePx * (index === 0 ? firstPart : (1 - firstPart) / (needs.length - 1));
  return needs.map((needPx, index) => {
    if (availablePx > 0 && needs.length > 1 && needPx > partPx(index)) return `${needPx}px`;
    return index === 0 && crowded ? `${CROWDED_FIRST * 100}%` : undefined;
  });
}

const sameNeeds = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((px, index) => px === b[index]);

/** `previewWidths` for the preview's table as it is painted: measured, as the list's table measures its cells, whenever
 *  its row changes, a part of a cell changes size or a font arrives. */
export function usePreviewWidths(table: () => HTMLTableElement | null, crowded: () => boolean): ComputedRef<(string | undefined)[]> {
  const needs = shallowRef<readonly number[]>([]);
  const availablePx = shallowRef(0);
  watchCells(table, { selector: 'tbody > tr > *', parts: (cell) => [...cell.children] }, (cells) => {
    const box = table();
    box?.setAttribute(MEASURING, '');
    let measured: number[];
    try {
      measured = cells.map(wordCellNeed);
    } finally {
      box?.removeAttribute(MEASURING);
    }
    if (!sameNeeds(measured, needs.value)) needs.value = measured;
    availablePx.value = box?.clientWidth ?? 0;
  });
  return computed(() => previewWidths({ availablePx: availablePx.value, needs: needs.value, crowded: crowded() }));
}
