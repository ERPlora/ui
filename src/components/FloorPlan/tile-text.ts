import type { FloorBox, FloorTable } from './model';

// Shares of the side of the plan's usual table (`FloorBox.unit`).
const NUMBER = 0.32;
const LINE = 0.12;
const GAP = 0.05;
const SIDE_ROOM = 0.16;
const ROUND_SIDE_ROOM = 0.04;

/** The smallest text that is still read, in pixels. */
const SMALLEST = 9;
const STEP = 0.5;

// What `FloorTile.vue` sets on the text, in ems of it.
const NUMBER_SPACING = -0.045;
const LINE_SIDES = 0.9;
const LINE_HEIGHT = 1.6;
/** The space above the letters and under them in a line of the number. */
const BLANK = 0.28;

/** The widths of the letters unlike the others, and the width of the others, in ems. */
const LETTERS: readonly (readonly [RegExp, number])[] = [
  [/[MWmw]/, 0.95],
  [/[fijlt\s\-.,:·]/, 0.4],
  [/\p{Lu}/u, 0.67],
];
const OTHER_LETTER = 0.61;

export interface TileText {
  /** The size of the number and the width it wraps at, in pixels. */
  number: number;
  width: number;
  /** The size of the line under it, in pixels; 0 when it does not fit at a size that is read. */
  line: number;
}

/** How wide a bold text is at most, in ems: a little over what the fonts of a tablet or a desktop take. */
export function boldWidth(text: string): number {
  return [...text].reduce((width, letter) => width + (LETTERS.find(([kind]) => kind.test(letter))?.[1] ?? OTHER_LETTER), 0);
}

/** How many lines a number takes in `room` ems, broken after a hyphen or at a space; `Infinity` if a piece is wider. */
export function writtenLines(number: string, room: number): number {
  const width = (text: string) => boldWidth(text.trimEnd()) + text.trimEnd().length * NUMBER_SPACING;
  let lines = 1;
  let line = '';
  for (const piece of number.match(/[^\s-]*[\s-]|[^\s-]+/g) ?? []) {
    if (width(piece) > room) return Infinity;
    if (width(line + piece) > room) {
      lines += 1;
      line = '';
    }
    line += piece;
  }
  return lines;
}

interface Tile {
  table: FloorTable;
  box: FloorBox;
}

/** The room across a table for letters `height` tall centred in it: a round one narrows where they begin and end. */
function roomAcross({ table, box }: Tile, height: number): number {
  const side = Math.min(box.width, box.unit);
  if (table.shape !== 'round') return box.width - SIDE_ROOM * side;
  const chord = box.width * Math.sqrt(Math.max(0, 1 - (height / box.height) ** 2));
  return Math.max(0, chord - ROUND_SIDE_ROOM * side);
}

/** The width a number of `size` wraps at with `under` pixels below it, or 0 if the table cannot hold them. */
function widthFor(tile: Tile, size: number, under: number): number {
  for (let lines = 1; lines * size + under <= tile.box.height; lines += 1) {
    const width = roomAcross(tile, (lines - BLANK) * size + under);
    if (writtenLines(tile.table.number, width / size) <= lines) return width;
  }
  return 0;
}

/** The largest number, up to the usual size, that the table holds with `under` pixels below it. */
function largestNumber(tile: Tile, under: number): Omit<TileText, 'line'> | null {
  for (let number = NUMBER * tile.box.unit; number >= SMALLEST; number -= STEP) {
    const width = widthFor(tile, number, under);
    if (width > 0) return { number, width };
  }
  return null;
}

function lineSize(tile: Tile): number {
  const { unit } = tile.box;
  const across = roomAcross(tile, (NUMBER + GAP + LINE * LINE_HEIGHT) * unit);
  const size = Math.min(LINE * unit, across / (boldWidth(tile.table.short) + LINE_SIDES));
  return size >= SMALLEST ? size : 0;
}

/** How large the number of a table and the line under it are written: as on the usual table of the plan, and smaller
 *  only where they would leave a table too small for them. */
export function tileText(table: FloorTable, box: FloorBox): TileText {
  const tile = { table, box };
  const line = lineSize(tile);
  const both = line > 0 && largestNumber(tile, GAP * box.unit + line * LINE_HEIGHT);
  if (both) return { ...both, line };
  return { ...(largestNumber(tile, 0) ?? { number: SMALLEST, width: box.width }), line: 0 };
}
