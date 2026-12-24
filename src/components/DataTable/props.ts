import type { DataTableLink } from './listTools';
import type {
  DataTableAction,
  DataTableActionEvent,
  DataTableColumn,
  DataTableColumnChoice,
  DataTableEntityLabel,
  DataTableFilterField,
  DataTableFilters,
  DataTableLabels,
  DataTablePrimaryAction,
  DataTableRowKey,
  DataTableSort,
  DataTableSortDir,
  DataTableToggleEvent,
} from './types';

/** What a page hands the DataTable. */
export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  /** The records. Server mode: only the current page. */
  rows: T[];
  /** Stable key of a row: a field or a function (`id` by default). */
  rowKey?: DataTableRowKey<T>;
  /** Rows per page (10 when unset). Client mode: a page given here is applied as it changes, and the person's pick
   *  is kept and emitted (`pageSizeChange`); unset, the table keeps its own. Server mode: the parent's. */
  pageSize?: number;
  /** Options of the rows-per-page selector; empty = no selector (and no footer on a single page). */
  pageSizeOptions?: number[];
  /** The rows-per-page selector (on by default). Off: no selector, and the footer still counts. */
  pageSizeChooser?: boolean;
  /** No rows at all. Default: the «No results» label. */
  emptyMessage?: string;
  /** Client mode: rows exist but the search hides them all. Default: the «noMatches» label. */
  noMatchesMessage?: string;
  /** Why the rows could not be loaded: an error state with «Retry» (emits `retry`) instead of rows.
   *  Painted under the `loadError` title unless it only repeats it. */
  error?: string;
  /** The rows are being loaded: an indicator instead of «empty»; rows on screen stay (busy). */
  loading?: boolean;
  /** Server mode: show the search box (client mode shows it with `searchKeys`). */
  searchable?: boolean;
  /** Client mode: fields the search box filters on. */
  searchKeys?: string[];
  /** Hint of the search box. Default: the «Search…» label. */
  searchPlaceholder?: string;
  /** `v-model:search`. `undefined` = not controlled: the table keeps what is typed. */
  search?: string;
  /** `v-model:filters` (the column filters by name). `undefined` = not controlled. */
  filters?: DataTableFilters;
  /** Filters with no column of their own (a field the list does not paint): after the columns' own, in the
   *  filters panel behind the toolbar's funnel; never in the column chooser (`DataTableFilterField`). */
  filterFields?: DataTableFilterField[];
  /** The filters the screen sets outside the table (a select of its own bar, a period above the list), named as the
   *  screen shows them: «Download» and the project's pieces say them with the value the list is asked with (the params
   *  of `table`). They paint no control and do not count on the funnel. */
  screenFilters?: DataTableFilterField[];
  /** What the server refused (a 422's `fieldErrors`, or the page's own reading of an amount), by
   *  filter name: painted under its control, and the funnel turns red. As the message of a form field, it is gone while
   *  that value is corrected in the filters panel, and back once the panel closes with that value still applied. */
  filterErrors?: Record<string, string>;
  /** Sort, page and search are the parent's: they are emitted, never applied to `rows`. */
  serverSide?: boolean;
  /** Server mode: records of the whole query. */
  total?: number;
  /** The current page, 0-based. Client mode: applied as it changes, and the person's moves are kept and emitted
   *  (`pageChange`); unset, the table keeps its own. Server mode: the parent's (0 when unset). */
  page?: number;
  /** The sort column. Client mode: applied as it changes, and a header pick is kept and emitted (`sortChange`);
   *  unset, the table keeps its own. Server mode: the parent's. */
  sort?: string;
  /** The direction of `sort`. */
  sortDir?: DataTableSortDir;
  /** Overrides of the chrome texts for this table (the rest come from i18n). */
  labels?: Partial<DataTableLabels>;
  /** Row action buttons (emit `action`), named for the row by its first column («Edit: Carlos»). Every row action
   *  goes here, not in the `row-actions` slot. Mark the row's main one `pinned` (it takes a button first) and a
   *  delicate one `menuOnly` (never a button). */
  actions?: DataTableAction<T>[];
  /** Buttons a row keeps, two at most (and by default); the rest go into «⋮», a `pinned` one taking a place first. */
  maxInlineActions?: number;
  /** A labelled create button in the toolbar (emits `add`). */
  addable?: boolean;
  /** The highlighted button of the toolbar (emits `primaryAction`). */
  primaryAction?: DataTablePrimaryAction;
  /** The column chooser, in the toolbar and behind «+N» (on by default). */
  columnPicker?: boolean;
  /** `v-model:columnChoice`: where the person put each column. `undefined` = the table keeps its own. */
  columnChoice?: DataTableColumnChoice;
  /** `v-model:expanded`: the key of the row open under itself, `null` for none. `undefined` = the table keeps its own. */
  expanded?: string | null;
  /** `v-model:record`: the id of the record the page shows in a window over the list, `null` for none. With
   *  `routeQuery` it has its own address, `open=<id>&modal=record`: opening it adds an entry that Back closes, and
   *  closing it (`null`) goes back, or, opened from a link, puts the list's address in its place. */
  record?: string | null;
  /** The key of the row the page shows beside the list, in a zone of its own (a conversation open beside its inbox):
   *  that row is marked as the one on view (`aria-current`), and nothing opens. */
  current?: string | null;
  /** A list with no record at all (loaded, nothing searched) paints only its empty state: no
   *  toolbar, no footer. A load, a failure or a search that finds nothing keep the toolbar. */
  hideToolbarWhenEmpty?: boolean;
  /** Fill the container's height: rows scroll inside, toolbar and footer stay. */
  fill?: boolean;
  /** Heading of the toolbar, with the record count. */
  title?: string;
  /** The whole row opens the record: emits `rowClick`, also on Enter/Space. */
  rowClickable?: boolean;
  /** Row selection with checkboxes and a selection bar. */
  selectable?: boolean;
  /** `v-model:selected` (row keys). `undefined` = the table keeps its own selection. */
  selected?: string[];
  /** What the footer counts: `{ one, many }` or a function of the count returning the noun
   *  («4 businesses», «1 invoice»). Default: the «record(s)» label. */
  entityLabel?: DataTableEntityLabel;
  /** The server table it shows (`useServerTable`): its list query, the read operation and its parameters now, gives
   *  «Download» (with the shell's `exportList`) and the project's pieces of the toolbar. Without one, neither. */
  table?: DataTableLink;
  /** «Import» in the toolbar: the file picked (`.csv`, `.xlsx`) is emitted as `import`. */
  importable?: boolean;
  /** The page is importing: «Import» shows its progress and cannot be pressed. */
  importing?: boolean;
  /** Files dragged from the computer and dropped anywhere on the table are emitted as `filesDrop`; while they are over
   *  it, the whole table says so (`labels.fileDrop`, `labels.fileDropHint`). The table neither uploads nor checks them. */
  fileDrop?: boolean;
  /** The list's state in the address (vue-router's `route.query`), so a reload, Back or a shared link shows it as it
   *  was left: search, sort, filters (one parameter each, by its name), page, page size, columns, the open row and an
   *  open dialog. `true` writes them under their own names; a second table of the screen passes its own prefix
   *  (`slots` writes `slots.page=2`). Off by default: a table inside a dialog keeps its state to itself. */
  routeQuery?: boolean | string;
  /** Prefix of the `data-testid` hooks; none without it. */
  testid?: string;
}

/** What the DataTable takes for a prop the page leaves out. */
export const DATA_TABLE_DEFAULTS = {
  rowKey: 'id' as never,
  pageSize: undefined,
  pageSizeOptions: () => [10, 25, 50, 100],
  pageSizeChooser: true,
  emptyMessage: undefined,
  noMatchesMessage: undefined,
  error: undefined,
  searchKeys: () => [],
  searchPlaceholder: undefined,
  search: undefined,
  filters: undefined,
  filterErrors: undefined,
  filterFields: undefined,
  screenFilters: undefined,
  total: 0,
  page: undefined,
  sort: undefined,
  sortDir: 'asc' as const,
  labels: undefined,
  actions: () => [],
  maxInlineActions: 2,
  primaryAction: undefined,
  columnPicker: true,
  columnChoice: undefined,
  expanded: undefined,
  record: undefined,
  title: '',
  selected: undefined,
  entityLabel: undefined,
  table: undefined,
  routeQuery: undefined,
  testid: undefined,
};

/** What the DataTable tells the page. */
export type DataTableEmits<T> = {
  rowClick: [row: T];
  action: [event: DataTableActionEvent<T>];
  sortChange: [sort: DataTableSort];
  pageChange: [page: number];
  /** Server mode, on a phone: grow the window of `rows` by one page, from the first row. */
  loadMore: [];
  /** A column's switch was flipped (`DataTableColumn.toggle`). */
  toggle: [payload: DataTableToggleEvent<T>];
  pageSizeChange: [size: number];
  'update:search': [value: string];
  'update:filters': [filters: DataTableFilters];
  /** Server mode: the column filters changed; query again with these (the active ones, by name). */
  filtersChange: [filters: DataTableFilters];
  'update:selected': [keys: string[]];
  'update:columnChoice': [choice: DataTableColumnChoice];
  'update:expanded': [key: string | null];
  'update:record': [id: string | null];
  add: [];
  primaryAction: [];
  retry: [];
  /** The file picked in «Import». */
  import: [file: File];
  /** The files dropped on the table (`fileDrop`), as the browser gave them. */
  filesDrop: [files: File[]];
};

type RowSlot<T> = (props: { row: T }) => unknown;
/** A column's `cell` slot (any name a column declares); `detail` when it is painted under the opened row. */
export type DataTableCellSlot<T> = (props: { row: T; value: unknown; column: DataTableColumn<T>; detail: boolean }) => unknown;
/** What the DataTable lets the page paint. */
export type DataTableSlots<T> = {
  /** The page's filters (a status select…): right after the search box. */
  filters?(): unknown;
  toolbar?(): unknown;
  'row-actions'?: RowSlot<T>;
  /** Replaces the content of the empty state (the search is the page's, through v-model:search). */
  empty?(): unknown;
  [cell: string]: DataTableCellSlot<T> | undefined;
};
