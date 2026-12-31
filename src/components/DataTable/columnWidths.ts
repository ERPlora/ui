export interface WidthColumn {
  key: string;
  minPx: number;
  /** What its content needs on one line, header included; 0 while nothing is measured. */
  needPx: number;
  /** The widest a data column grows to show its content; the first column has none. */
  maxPx?: number;
}

export interface ColumnWidthsInput {
  /** What the columns in the table share: the box less the cells that are not columns. */
  availablePx: number;
  /** The columns in the table, the first one naming the row. */
  columns: readonly WidthColumn[];
  /** The first column is the record's identity and takes whatever the others leave. */
  firstTakesRest: boolean;
}

export interface TightColumnsInput {
  /** What the columns in the table share. */
  availablePx: number;
  /** The columns in the table, the first one naming the row. */
  shown: readonly string[];
  /** The width of each one but the first, which has what they leave. */
  widths: Readonly<Record<string, number>>;
  /** What the widest cell of each one needs to show whole. */
  needs: Readonly<Record<string, number>>;
}

/** The columns in the table narrower than their widest cell. PURE. */
export function tightColumns({ availablePx, shown, widths, needs }: TightColumnsInput): string[] {
  const firstPx = availablePx - Object.values(widths).reduce((sum, px) => sum + px, 0);
  return shown.filter((key, index) => (index === 0 ? firstPx : (widths[key] ?? 0)) < (needs[key] ?? 0));
}

/** What a column asks for: its content, between its minimum and its maximum. */
const desiredPx = (column: WidthColumn): number => Math.max(column.minPx, Math.min(column.needPx, column.maxPx ?? Number.POSITIVE_INFINITY));
/** What a column asks for to show its content whole, past its maximum: from what another column does not use, once
 *  every column has what it asks for within its maximum. */
const wholePx = (column: WidthColumn): number => Math.max(column.minPx, column.needPx);

type Wants = (column: WidthColumn) => number;

/** Grows the columns towards what they ask for (`wants`), the smallest need first, so a short value shows whole before a
 *  long one grows; what cannot make a column whole is shared evenly. Returns the room left. */
function growToContent({ columns, widths }: { columns: readonly WidthColumn[]; widths: number[] }, room: number, wants: Wants = desiredPx): number {
  const order = columns.map((_, index) => index).sort((a, b) => wants(columns[a]) - widths[a] - (wants(columns[b]) - widths[b]));
  for (const [n, index] of order.entries()) {
    const missing = wants(columns[index]) - widths[index];
    if (missing > room) {
      for (const rest of order.slice(n)) widths[rest] += room / (order.length - n);
      return 0;
    }
    widths[index] += missing;
    room -= missing;
  }
  return room;
}

/** What a column has of `px` that its content does not use; nothing for a column not measured yet. */
const spareOf = (column: WidthColumn, px: number): number => (column.needPx > 0 ? Math.max(0, px - column.needPx) : 0);

/** The columns of a table as they are being laid out: the first one, which has what the others leave, and the others
 *  with their widths, as they stand now. */
interface Layout {
  availablePx: number;
  first: WidthColumn;
  data: readonly WidthColumn[];
  widths: number[];
}

/** Lends the columns that do not show their content, the first one included, what the others have spare, up to what
 *  each asks for (`wants`): each gives in proportion to what it has spare, and only what the short ones miss, as a
 *  browser's automatic table layout shrinks a column to its content before it cuts another. */
function lendSpare({ availablePx, first, data, widths }: Layout, wants: Wants): void {
  const all = [first, ...data];
  const now = [availablePx - widths.reduce((sum, px) => sum + px, 0), ...widths];
  const short = all.flatMap((column, index) => (now[index] < Math.min(wants(column), column.needPx) ? [index] : []));
  const missing = short.reduce((sum, index) => sum + wants(all[index]) - now[index], 0);
  const spares = all.map((column, index) => spareOf(column, now[index]));
  const spare = spares.reduce((sum, px) => sum + px, 0);
  const lent = Math.min(missing, spare);
  if (lent <= 0) return;
  // Never under its own content: lent in fractions, a column could come back a hair short and lose a pixel when rounded down.
  spares.forEach((px, index) => {
    if (px > 0) now[index] = Math.max(all[index].needPx, now[index] - (lent * px) / spare);
  });
  const grown = short.map((index) => now[index]);
  growToContent({ columns: short.map((index) => all[index]), widths: grown }, lent, wants);
  short.forEach((index, n) => (now[index] = grown[n]));
  data.forEach((_, index) => (widths[index] = now[index + 1]));
}

/** What the first column has past its content goes to every column, in proportion to its width. */
function spreadRest({ availablePx, first, widths }: Layout): void {
  const firstNow = availablePx - widths.reduce((sum, px) => sum + px, 0);
  const firstPx = Math.min(firstNow, wholePx(first));
  const rest = firstNow - firstPx;
  if (rest <= 0) return;
  const total = firstPx + widths.reduce((sum, px) => sum + px, 0);
  widths.forEach((px, index) => (widths[index] = px + (rest * px) / total));
}

/** The width of every column in the table but the first, which the table leaves to take the rest: each data column
 *  as wide as its content (between its minimum and its maximum) before the first one grows. A column that would still
 *  be cut, the first one included, takes what the others do not use of their width: first up to its maximum, then a
 *  long text past it. Past that, the identity takes the rest, as a flexible column does; any other first column (a date)
 *  shows its content and the rest is spread over every column in proportion to its width, as a browser's automatic
 *  table layout does. Widths round down, so the table never needs more than its box. PURE. */
export function columnWidths({ availablePx, columns, firstTakesRest }: ColumnWidthsInput): Record<string, number> {
  const [first, ...data] = columns;
  if (!first || !data.length || !Number.isFinite(availablePx) || availablePx <= 0) return {};
  const layout: Layout = { availablePx, first, data, widths: data.map((column) => column.minPx) };
  const room = availablePx - first.minPx - layout.widths.reduce((sum, px) => sum + px, 0);
  if (room > 0) growToContent({ columns: data, widths: layout.widths }, room);
  for (const wants of [desiredPx, wholePx]) lendSpare(layout, wants);
  if (!firstTakesRest) spreadRest(layout);
  return Object.fromEntries(data.map((column, index) => [column.key, Math.floor(layout.widths[index])]));
}
