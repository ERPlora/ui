import { ref } from 'vue';

import { cssZoomOf } from '../../shell/css-zoom';
import { cssPx, runPx, sidesPx, textNodes, watchCells } from './useCellsWidth';

/** The cells of the table's columns, in its head and its rows; a child row's cells belong to no column. */
const COLUMN_CELL = 'tr > [data-column]';
/** While the box carries it, the table's stylesheet lays every cell's content out whole: on one line, nothing cut and
 *  as wide as the content itself, a slot that fills its cell included. */
export const MEASURING = 'data-measuring';
/** The pieces a line of text may break between: at a space, and after a hyphen. */
const WORD = /[^\s-]+-?/g;
/** A document number inside a text (`TextWithCodes`): one word, its hyphens included. */
const WHOLE_DATUM = '.ep-text-whole';
/** A text laid out so never wraps: it is cut, at most, and breaks no word. */
const NO_WRAP = new Set(['nowrap', 'pre']);
/** A cell the row marks as one whose text is never cut, by «…» or not (`keepsTextWhole`: a figure, a day with its
 *  time): a text in it that never wraps counts whole. */
const WHOLE = 'data-table__cell--whole';
/** The second line of an amount, which gives way first in a column short of room. */
const GIVES_WAY = '.data-table__secondary';

/** An element's width as laid out, in CSS px (`getBoundingClientRect` comes in screen px, which a zoomed interface
 *  scales). */
const widthPx = (el: Element): number => el.getBoundingClientRect().width / cssZoomOf(el);

/** What a column's cell needs to show its content whole, in CSS px, padding and borders included: its content (a body
 *  cell's, or a header's label with the sort caret) as the box lays it out while measuring. 0 for a cell the table has
 *  not filled. */
export function columnCellNeed(cell: HTMLElement): number {
  const content = cell.firstElementChild;
  if (!content) return 0;
  const style = getComputedStyle(cell);
  return Math.ceil(widthPx(content) + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

function widestWordPx(text: Text, breakCodes = false): number {
  if (!breakCodes && text.parentElement?.closest(WHOLE_DATUM)) return runPx(text, 0, text.data.length) / cssZoomOf(text.parentElement);
  let widest = 0;
  for (const word of text.data.matchAll(WORD)) widest = Math.max(widest, runPx(text, word.index, word.index + word[0].length));
  return widest / cssZoomOf(text.parentElement ?? document.documentElement);
}

/** The widest piece of a text that must not break, in CSS px: its widest word or, for a text that never wraps, the
 *  whole of it in a cell that keeps its text whole and nothing anywhere else. */
function unbrokenPx(text: Text, whole: boolean, breakCodes: boolean): number {
  const parent = text.parentElement;
  if (!parent) return 0;
  if (!NO_WRAP.has(getComputedStyle(parent).whiteSpace)) return widestWordPx(text, breakCodes);
  return whole && !parent.closest(GIVES_WAY) ? runPx(text, 0, text.data.length) / cssZoomOf(parent) : 0;
}

/** The box a text's lines are laid in: its nearest element, up to the cell's content, that is not laid out inline. */
function linesBox(text: Text, content: Element): Element {
  for (let el = text.parentElement; el && el !== content; el = el.parentElement) {
    if (!['inline', 'contents'].includes(getComputedStyle(el).display)) return el;
  }
  return content;
}

/** What stands beside a text's lines in the cell's content, in CSS px: before them, everything from the content's
 *  left edge to where the lines start (an icon and its gap, a pill's padding and dot); after them, the right padding
 *  and borders of the boxes they sit in. */
function besidePx(box: Element, content: Element): number {
  const style = getComputedStyle(box);
  const start = (box.getBoundingClientRect().left - content.getBoundingClientRect().left) / cssZoomOf(box);
  let after = 0;
  for (let el: Element | null = box; el && el !== content.parentElement; el = el.parentElement) {
    const each = getComputedStyle(el);
    after += cssPx(each.paddingRight) + cssPx(each.borderRightWidth);
  }
  return Math.max(0, start + cssPx(style.borderLeftWidth) + cssPx(style.paddingLeft)) + after;
}

/** What stands beside a header's label, in CSS px: everything the header's content holds on its one line but the
 *  label's text, its sort caret before or after it included, as the box lays it out whole. */
function headerBesidePx(label: Element, content: Element): number {
  const style = getComputedStyle(label);
  return Math.max(0, widthPx(content) - widthPx(label) + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

/** What a cell needs so that no word of a text that may wrap breaks, in CSS px: the text's widest word, what stands
 *  beside its lines in the content laid out whole and the cell's padding and borders. A text that never wraps is cut,
 *  at most, and does not count; in a cell that keeps its text whole (a figure, a day with its time) it counts whole (an
 *  amount's second line aside). With `breakCodes`, a document number may break at its hyphens. 0 for a cell with no such
 *  text. */
export function wordCellNeed(cell: HTMLElement, { breakCodes = false } = {}): number {
  const whole = cell.classList.contains(WHOLE);
  return textCellNeed(cell, (text) => unbrokenPx(text, whole, breakCodes));
}

/** What a cell needs for the widest piece of its texts, as `piecePx` measures one, in CSS px, with what stands beside
 *  its lines and the cell's padding and borders; 0 when none counts. */
function textCellNeed(cell: HTMLElement, piecePx: (text: Text) => number): number {
  const content = cell.firstElementChild;
  if (!content) return 0;
  const beside = cell.closest('thead') ? headerBesidePx : besidePx;
  let need = 0;
  for (const text of textNodes(content)) {
    const word = piecePx(text);
    if (word) need = Math.max(need, word + beside(linesBox(text, content), content));
  }
  if (!need) return 0;
  const style = getComputedStyle(cell);
  return Math.ceil(need + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

type Needs = Readonly<Record<string, number>>;

const sameNeeds = (a: Needs, b: Needs): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, px]) => b[key] === px);

/** Each column's widest need of its cells, by column key: whole, whole without its header, so that no word breaks, and
 *  so that none would if its text went over several lines. */
function measureCells(cells: readonly HTMLElement[]): Record<'whole' | 'body' | 'words' | 'wrapped', Needs> {
  const whole: Record<string, number> = {};
  const body: Record<string, number> = {};
  const words: Record<string, number> = {};
  const wrapped: Record<string, number> = {};
  for (const cell of cells) {
    const key = cell.dataset.column ?? '';
    const need = columnCellNeed(cell);
    whole[key] = Math.max(whole[key] ?? 0, need);
    if (!cell.closest('thead')) body[key] = Math.max(body[key] ?? 0, need);
    words[key] = Math.max(words[key] ?? 0, wordCellNeed(cell));
    wrapped[key] = Math.max(wrapped[key] ?? 0, textCellNeed(cell, (text) => widestWordPx(text)));
  }
  return { whole, body, words, wrapped };
}

/** What each column needs, by column key, measured as the rows are painted: to show its widest cell whole, its header
 *  included (`measured`; a column without cells on screen is not in it) or not (`cells`), and so that no word of its cells breaks
 *  and no figure is cut (`words`; `wrapped`, its widest word alone, were its text to go over several lines; a column whose cells have left the table keeps the last one, so it does not come back
 *  only to leave again). The box is laid out whole and back within the same task, so nothing is painted so and the widths the table
 *  gives never feed back into what it measures. */
export function useColumnsWidth(box: () => HTMLElement | null) {
  const measured = ref<Needs>({});
  const body = ref<Needs>({});
  const words = ref<Needs>({});
  const wrapped = ref<Needs>({});
  const parts = (cell: HTMLElement): Element[] => [...cell.children].flatMap((child) => [child, ...child.children]);
  watchCells(box, { selector: COLUMN_CELL, parts }, (cells) => {
    box()?.setAttribute(MEASURING, '');
    let needs: ReturnType<typeof measureCells>;
    try {
      needs = measureCells(cells);
    } finally {
      box()?.removeAttribute(MEASURING);
    }
    if (!sameNeeds(needs.whole, measured.value)) measured.value = needs.whole;
    if (!sameNeeds(needs.body, body.value)) body.value = needs.body;
    if (!sameNeeds(needs.wrapped, wrapped.value)) wrapped.value = needs.wrapped;
    const known = { ...words.value, ...needs.words };
    if (!sameNeeds(known, words.value)) words.value = known;
  });
  return { measured, cells: body, words, wrapped };
}
