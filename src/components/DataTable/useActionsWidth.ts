import { cssPx, sidesPx, useCellsWidth } from './useCellsWidth';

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

/** The widest row actions cell in the box, measured as it is painted. 0 with nothing to measure. */
export function useActionsWidth(box: () => HTMLElement | null) {
  return useCellsWidth(box, { selector: ACTIONS_CELL, need: actionsCellNeed, parts: (cell) => [...(cell.firstElementChild?.children ?? [])] });
}
