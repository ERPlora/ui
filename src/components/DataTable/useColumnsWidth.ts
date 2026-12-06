import { ref } from 'vue';

import { cssZoomOf } from '../../shell/css-zoom';
import { sidesPx, watchCells } from './useCellsWidth';

/** The cells of the table's columns, in its head and its rows; a child row's cells belong to no column. */
const COLUMN_CELL = 'tr > [data-column]';
/** While the box carries it, the table's stylesheet lays every cell's content out whole: on one line, nothing cut and
 *  as wide as the content itself, a slot that fills its cell included. */
const MEASURING = 'data-measuring';

/** What a column's cell needs to show its content whole, in CSS px, padding and borders included: its content (a body
 *  cell's, or a header's label with the sort caret) as the box lays it out while measuring. 0 for a cell the table has
 *  not filled. */
export function columnCellNeed(cell: HTMLElement): number {
  const content = cell.firstElementChild;
  if (!content) return 0;
  const style = getComputedStyle(cell);
  return Math.ceil(content.getBoundingClientRect().width / cssZoomOf(content) + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

const sameNeeds = (a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, px]) => b[key] === px);

/** What each column needs to show its widest cell whole, its header included, by column key, measured as the rows are
 *  painted. The box is laid out whole and back within the same task, so nothing is painted so and the widths the table
 *  gives never feed back into what it measures. A column without cells on screen is not in it. */
export function useColumnsWidth(box: () => HTMLElement | null) {
  const measured = ref<Readonly<Record<string, number>>>({});
  const parts = (cell: HTMLElement): Element[] => [...cell.children].flatMap((child) => [child, ...child.children]);
  watchCells(box, { selector: COLUMN_CELL, parts }, (cells) => {
    const needs: Record<string, number> = {};
    box()?.setAttribute(MEASURING, '');
    try {
      for (const cell of cells) {
        const key = cell.dataset.column ?? '';
        needs[key] = Math.max(needs[key] ?? 0, columnCellNeed(cell));
      }
    } finally {
      box()?.removeAttribute(MEASURING);
    }
    if (!sameNeeds(needs, measured.value)) measured.value = needs;
  });
  return { measured };
}
