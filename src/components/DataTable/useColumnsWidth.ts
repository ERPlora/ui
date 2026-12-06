import { ref } from 'vue';

import { cssPx, runPx, sidesPx, watchCells } from './useCellsWidth';

/** The cells of the table's columns, in its head and its rows; a child row's cells belong to no column. */
const COLUMN_CELL = 'tr > [data-column]';

/** How wide the text under a node paints on one line, whether the column clips or wraps it. */
function textPx(root: Node): number {
  if (root instanceof Text) return runPx(root, 0, root.length);
  let width = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) width += runPx(node as Text, 0, (node as Text).length);
  return width;
}

/** The identity: its picture or icon tile, the gap after it and its widest line. Its own box fills the cell. */
function identityPx(identity: HTMLElement): number {
  const icon = identity.querySelector<HTMLElement>('.data-table__identity-icon');
  const lines = [...(identity.querySelector('.data-table__identity-text')?.children ?? [])].map(textPx);
  return (icon ? icon.offsetWidth + cssPx(getComputedStyle(identity).columnGap) : 0) + Math.max(0, ...lines);
}

/** One item of a cell: a text as wide as it paints; anything else as drawn, or as its text when the column wraps it.
 *  The note under a switch takes a line of its own and does not count. */
function itemPx(node: ChildNode): number {
  if (node instanceof Text) return textPx(node);
  if (!(node instanceof HTMLElement) || node.classList.contains('data-table__cell-note')) return 0;
  if (node.classList.contains('data-table__identity')) return identityPx(node);
  if (node.classList.contains('data-table__text')) return textPx(node);
  return Math.max(node.offsetWidth + sidesPx(getComputedStyle(node), 'margin'), textPx(node));
}

/** A body cell's content: its items side by side, with the gaps between them. */
function contentPx(content: Element): number {
  const widths = [...content.childNodes].map(itemPx).filter((px) => px > 0);
  const gaps = cssPx(getComputedStyle(content).columnGap) * Math.max(0, widths.length - 1);
  return widths.reduce((sum, px) => sum + px, 0) + gaps;
}

/** A header: its label with its padding and, when it sorts, room for the caret, which hovering shows. */
function headPx(label: Element): number {
  const style = getComputedStyle(label);
  const caret = label.querySelector('.data-table__caret');
  const caretPx = caret ? cssPx(getComputedStyle(caret).fontSize) + cssPx(style.columnGap) : 0;
  return textPx(label) + sidesPx(style, 'padding') + caretPx;
}

/** What a column's cell needs to show its content on one line, in CSS px, padding and borders included. 0 for a cell
 *  the table has not filled. */
export function columnCellNeed(cell: HTMLElement): number {
  const inner = cell.firstElementChild;
  if (!inner) return 0;
  const content = cell.closest('thead') ? headPx(inner) : contentPx(inner);
  const style = getComputedStyle(cell);
  return Math.ceil(content + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

const sameNeeds = (a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, px]) => b[key] === px);

/** What each column needs to show its widest cell on one line, its header included, by column key, measured as the
 *  rows are painted. A column without cells on screen is not in it. */
export function useColumnsWidth(box: () => HTMLElement | null) {
  const measured = ref<Readonly<Record<string, number>>>({});
  const parts = (cell: HTMLElement): Element[] => [...cell.children].flatMap((child) => [child, ...child.children]);
  watchCells(box, { selector: COLUMN_CELL, parts }, (cells) => {
    const needs: Record<string, number> = {};
    for (const cell of cells) {
      const key = cell.dataset.column ?? '';
      needs[key] = Math.max(needs[key] ?? 0, columnCellNeed(cell));
    }
    if (!sameNeeds(needs, measured.value)) measured.value = needs;
  });
  return { measured };
}
