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

const desiredPx = (column: WidthColumn): number => Math.max(column.minPx, Math.min(column.needPx, column.maxPx ?? Number.POSITIVE_INFINITY));

/** Grows the columns towards what their content needs, the smallest need first, so a short value shows whole before a
 *  long one grows; what cannot make a column whole is shared evenly. Returns the room left. */
function growToContent(columns: readonly WidthColumn[], widths: number[], room: number): number {
  const order = columns.map((_, index) => index).sort((a, b) => desiredPx(columns[a]) - widths[a] - (desiredPx(columns[b]) - widths[b]));
  for (const [n, index] of order.entries()) {
    const missing = desiredPx(columns[index]) - widths[index];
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

/** Lends the columns still short of their content what the others, the first one included, have spare: each gives in
 *  proportion to what it has spare, and only what the short ones miss, as a browser's automatic table layout shrinks a
 *  column to its content before it cuts another. */
function lendSpare(first: WidthColumn, data: readonly WidthColumn[], widths: number[]): void {
  const short = data.flatMap((column, index) => (widths[index] < desiredPx(column) ? [index] : []));
  const missing = short.reduce((sum, index) => sum + desiredPx(data[index]) - widths[index], 0);
  const spares = data.map((column, index) => spareOf(column, widths[index]));
  const spare = spareOf(first, first.minPx) + spares.reduce((sum, px) => sum + px, 0);
  const lent = Math.min(missing, spare);
  if (lent <= 0) return;
  spares.forEach((px, index) => (widths[index] -= (lent * px) / spare));
  const grown = short.map((index) => widths[index]);
  growToContent(
    short.map((index) => data[index]),
    grown,
    lent,
  );
  short.forEach((index, n) => (widths[index] = grown[n]));
}

/** The width of every column in the table but the first, which the table leaves to take the rest: each data column
 *  as wide as its content (between its minimum and its maximum) before the first one grows, and when the room runs
 *  out, a column whose content is shorter than its minimum gives what it does not use to one that would be cut. Past
 *  that, the identity takes the rest, as a flexible column does; any other first column (a date) shows its content and
 *  the rest is spread over every column in proportion to its width, as a browser's automatic table layout does. Widths
 *  round down, so the table never needs more than its box. PURE. */
export function columnWidths({ availablePx, columns, firstTakesRest }: ColumnWidthsInput): Record<string, number> {
  const [first, ...data] = columns;
  if (!first || !data.length || !Number.isFinite(availablePx) || availablePx <= 0) return {};
  const widths = data.map((column) => column.minPx);
  let room = availablePx - first.minPx - widths.reduce((sum, px) => sum + px, 0);
  if (room > 0) room = growToContent(data, widths, room);
  if (room <= 0) lendSpare(first, data, widths);
  if (!firstTakesRest && room > 0) {
    const firstPx = first.minPx + Math.min(room, Math.max(0, first.needPx - first.minPx));
    room -= firstPx - first.minPx;
    const total = firstPx + widths.reduce((sum, px) => sum + px, 0);
    widths.forEach((px, index) => (widths[index] = px + (room * px) / total));
  }
  return Object.fromEntries(data.map((column, index) => [column.key, Math.floor(widths[index])]));
}
