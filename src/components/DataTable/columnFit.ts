/** Where the person put a column in the column chooser; a column without a choice is placed automatically. */
export type ColumnPlacement = 'table' | 'row';

export interface FitColumn {
  key: string;
  /** Lower stays longer. */
  priority?: number;
  minWidthPx: number;
  /** The minimum the column declares, when a figure of its cells asks for more (`minWidthPx`): the last column beside
   *  the name stays while this one fits, and the name gives up the rest. */
  ownMinPx?: number;
}

export interface ColumnFitInput {
  availablePx: number;
  /** The first column identifies the row and is never hidden. */
  columns: readonly FitColumn[];
  /** In the order the person made them: the latest "table" mark is the first to give way. */
  choices: Readonly<Record<string, ColumnPlacement>>;
  /** Cells that are not data columns: checkbox, expand arrow, row menu. */
  fixedPx: number;
  /** What the widest word of the names on screen needs: it pushes less important columns out so the word stays whole,
   *  but never the last one, since a table with only the names says nothing. Beside that one, the word breaks. */
  identityWordPx?: number;
}

/** Both lists keep the order of `columns`; `hidden` is empty when everything fits. */
export interface ColumnFit {
  shown: string[];
  hidden: string[];
}

const DEFAULT_PRIORITY = 10;

/** Drops columns one at a time, the least important first, until the minimum widths plus the fixed cells fit
 *  (or only the identity is left), the way DataTables Responsive and SAP Fiori's pop-in do. When not even the last one
 *  fits alone beside the name, the ones that left before it come back, the most important first, while they fit: a
 *  column too wide even alone never leaves the table with only the names. PURE. */
export function fitColumns({ availablePx, columns, choices, fixedPx, identityWordPx = 0 }: ColumnFitInput): ColumnFit {
  const [identity, ...others] = columns;
  if (!identity) return { shown: [], hidden: [] };
  const placements = new Map(Object.entries(choices));
  const inTable = new Set([identity, ...others.filter((column) => placements.get(column.key) !== 'row')]);
  const wordPx = Math.max(0, identityWordPx - identity.minWidthPx);
  let used = fixedPx + sumWidths(inTable);
  /** Beside the name, the last column keeps only its own minimum and the name's word breaks. */
  const fits = (): boolean => {
    const last = inTable.size === 2 ? others.find((column) => inTable.has(column)) : undefined;
    return used + (last ? (last.ownMinPx ?? last.minWidthPx) - last.minWidthPx : wordPx) <= availablePx;
  };
  const dropped: FitColumn[] = [];
  for (const column of dropOrder(others, placements)) {
    if (fits()) break;
    inTable.delete(column);
    used -= column.minWidthPx;
    dropped.push(column);
  }
  for (const column of inTable.size === 1 ? dropped.reverse() : []) {
    inTable.add(column);
    used += column.minWidthPx;
    if (fits()) continue;
    inTable.delete(column);
    used -= column.minWidthPx;
  }
  return {
    shown: columns.filter((column) => inTable.has(column)).map((column) => column.key),
    hidden: columns.filter((column) => !inTable.has(column)).map((column) => column.key),
  };
}

/** Whether the table `a` shows more of what matters than `b`, both of the same columns: more columns, or as many and
 *  the most important column where they differ (the last to leave, `dropOrder`) is in `a`. PURE. */
export function betterFit(a: ColumnFit, b: ColumnFit, { columns, choices }: Pick<ColumnFitInput, 'columns' | 'choices'>): boolean {
  if (a.shown.length !== b.shown.length) return a.shown.length > b.shown.length;
  const mostImportantFirst = dropOrder(columns.slice(1), new Map(Object.entries(choices))).reverse();
  const first = mostImportantFirst.find((column) => a.shown.includes(column.key) !== b.shown.includes(column.key));
  return first !== undefined && a.shown.includes(first.key);
}

/** Automatic columns first (highest priority number, then rightmost), then the marked ones, latest mark first. */
function dropOrder(columns: readonly FitColumn[], placements: ReadonlyMap<string, ColumnPlacement>): FitColumn[] {
  const automatic = columns
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => !placements.has(column.key))
    .sort((a, b) => priorityOf(b.column) - priorityOf(a.column) || b.index - a.index)
    .map(({ column }) => column);
  const byKey = new Map(columns.map((column) => [column.key, column]));
  const marked = [...placements]
    .filter(([, placement]) => placement === 'table')
    .flatMap(([key]) => byKey.get(key) ?? [])
    .reverse();
  return [...automatic, ...marked];
}

function priorityOf(column: FitColumn): number {
  return column.priority ?? DEFAULT_PRIORITY;
}

function sumWidths(columns: Iterable<FitColumn>): number {
  let total = 0;
  for (const column of columns) total += column.minWidthPx;
  return total;
}
