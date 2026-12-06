import { cssPx, runPx, sidesPx, useCellsWidth } from './useCellsWidth';

const IDENTITY_CELL = 'tr.data-table__row > .data-table__cell--identity';
/** The pieces a line of text may break between: at a space, and after a hyphen. */
const WORD = /[^\s-]+-?/g;

function widestWordPx(root: Element): number {
  let widest = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    for (const word of text.data.matchAll(WORD)) widest = Math.max(widest, runPx(text, word.index, word.index + word[0].length));
  }
  return widest;
}

/** What stands before the name on its line: the identity's icon tile and the gap after it. */
function leadPx(cell: HTMLElement): number {
  const identity = cell.querySelector<HTMLElement>('.data-table__identity');
  const icon = identity?.querySelector<HTMLElement>('.data-table__identity-icon');
  return identity && icon ? icon.offsetWidth + cssPx(getComputedStyle(identity).columnGap) : 0;
}

/** What the first column's cell needs so that no word of its text breaks, in CSS px: its widest word, what stands
 *  before the name and its padding and borders. 0 while it paints no text. */
export function identityCellNeed(cell: HTMLElement): number {
  const word = widestWordPx(cell);
  if (!word) return 0;
  const style = getComputedStyle(cell);
  return Math.ceil(word + leadPx(cell) + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

/** The widest need of the first column among the rows in the box, measured as they are painted. */
export function useIdentityWidth(box: () => HTMLElement | null) {
  return useCellsWidth(box, { selector: IDENTITY_CELL, need: identityCellNeed, parts: (cell) => [...cell.children] });
}
