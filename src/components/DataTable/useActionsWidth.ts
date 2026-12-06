import { cssPx, sidesPx, watchCells } from './useCellsWidth';

const ACTIONS_CELL = 'tr.data-table__row > td.data-table__cell--actions';

/** What a row actions cell needs to hold its controls side by side, in CSS px (`offsetWidth`, which a zoomed
 *  interface does not scale): the controls with their margins, the gaps between them and the cell's padding and
 *  borders. 0 while it holds nothing the browser has sized. */
export function actionsCellNeed(cell: HTMLElement): number {
  const strip = cell.firstElementChild;
  const controls = [...(strip?.children ?? [])].filter((el): el is HTMLElement => el instanceof HTMLElement && el.offsetWidth > 0);
  if (!strip || !controls.length) return 0;
  const widths = controls.reduce((sum, el) => sum + el.offsetWidth + sidesPx(getComputedStyle(el), 'margin'), 0);
  const gaps = cssPx(getComputedStyle(strip).columnGap) * (controls.length - 1);
  const style = getComputedStyle(cell);
  return Math.ceil(widths + gaps + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

/** Hands `measured` the widest row actions cell in the box each time the cells are measured as painted, even when it
 *  is the same as the last time; 0 with nothing to measure. Gives back a way to measure them again now. */
export function useActionsWidth(box: () => HTMLElement | null, measured: (px: number) => void): () => void {
  return watchCells(box, { selector: ACTIONS_CELL, parts: (cell) => [...(cell.firstElementChild?.children ?? [])] }, (cells) =>
    measured(Math.max(0, ...cells.map(actionsCellNeed))),
  );
}
