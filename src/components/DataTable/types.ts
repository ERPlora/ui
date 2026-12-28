import type { ColumnPlacement } from './columnFit';
import type en from './locales/en.json';

export type DataTableSortDir = 'asc' | 'desc';

/**
 * What a cell holds, and how it gives way in a column too narrow for it (it is whole again under the opened row):
 *   - `text`: the column's text on one line, cut by «…», also a long one, but in a column aligned to the right;
 *   - `tags`: one label per item of `tags`, the ones that fit and a «+N»;
 *   - `amount`: the column's text and, under it, its `secondary` one, which leaves first;
 *   - `date`: the day of `row[key]` in the person's language, long («30 nov 2026») or in figures («30/11/26»);
 *   - `dateTime`: an instant, `row[key]` with its day and time in the person's language («30 nov 2026, 9:05»), or what
 *     `format` says, on one line and never cut: the column keeps the width of its text and a less important column
 *     leaves first, as for a figure;
 *   - `actions`: controls of its own, where a tap never opens the row.
 */
export type DataTableCellType = 'text' | 'tags' | 'amount' | 'date' | 'dateTime' | 'actions';

/** Payload of `sortChange` (server mode). */
export interface DataTableSort {
  sort: string;
  dir: DataTableSortDir;
}

/** Where the person put each column in the column chooser (`v-model:columnChoice`), in the order they did it:
 *  `table` keeps it in the table, `row` shows it only when the row opens. A column with no entry is placed
 *  automatically. */
export type DataTableColumnChoice = Record<string, ColumnPlacement>;

/**
 * How a column filters (free text by «contains», a closed domain by equality, never the other way
 * round):
 *   - `text`: free text, «contains», case-insensitive, on what the cell paints;
 *   - `select`: a closed domain (`options`), exact equality on the row's field; a list field (a sale's
 *     payment methods) matches when one of its items is the value;
 *   - `date`: one day (`YYYY-MM-DD`), the local day of the row's date or date-time;
 *   - `range`: a numeric range, both ends inclusive and each optional (`<key>_from`, `<key>_to`);
 *   - `daterange`: a range of days, both ends inclusive and each optional (`<key>_from`, `<key>_to`);
 *   - `boolean`: a yes/no («All», «Yes», «No»), as `'true'`/`'false'`;
 *   - `lookup`: one choice among more than a list can hold (staff, accounts…): the page's `load`
 *     asks the server for what is typed; exact equality on the row's field, or one of its items in a list.
 */
export type DataTableFilterType = 'text' | 'select' | 'date' | 'range' | 'daterange' | 'boolean' | 'lookup';

/** One value of a `select` or `lookup` filter: `value` is what the row holds (and the server receives). */
export interface DataTableFilterOption {
  value: string;
  label: string;
}

interface DataTableFilterBase {
  /** Name of the filter in `filters` and the row field it reads (`category_id` behind a column that
   *  paints the category's name). Default: the column key. A range takes `<key>_from`/`<key>_to`. */
  key?: string;
}

export interface DataTableTextFilter extends DataTableFilterBase {
  type: 'text';
  /** The longest text the server takes. */
  maxlength?: number;
}

export interface DataTableSelectFilter extends DataTableFilterBase {
  type: 'select';
  options?: DataTableFilterOption[];
}

export interface DataTableDateFilter extends DataTableFilterBase {
  type: 'date';
}

export interface DataTableBooleanFilter extends DataTableFilterBase {
  type: 'boolean';
}

export interface DataTableRangeFilter extends DataTableFilterBase {
  type: 'range';
  /** The names of its two ends in `filters` (`['priceMin', 'priceMax']`). Default `<key>_from`/`<key>_to`. */
  keys?: readonly [string, string];
  min?: number;
  max?: number;
  /** A whole step (`1`) makes it a range of whole numbers: the number keyboard, and its ends read with the thousands of
   *  the page's language («1.000» in Spanish is a thousand). */
  step?: number;
  /** An amount as the person types it (`2,50`): a text box with the decimal keyboard, sent as typed;
   *  the page reads it and says what it cannot through `filterErrors`. No `min`/`max` then. */
  amount?: boolean;
}

export interface DataTableDateRangeFilter extends DataTableFilterBase {
  type: 'daterange';
  /** The names of its two ends in `filters`. Default `<key>_from`/`<key>_to`. */
  keys?: readonly [string, string];
}

export interface DataTableLookupFilter extends DataTableFilterBase {
  type: 'lookup';
  /** The first matches of what is typed (`''`: the first ones), from the server. A rejection is
   *  painted as the field's error, with «Retry». */
  load: (query: string) => Promise<DataTableFilterOption[]>;
  /** The applied value with its label, so the field names a value the person did not pick here (one
   *  from the address). Without it, a value picked in this table keeps the label it was picked with. */
  selected?: DataTableFilterOption;
}

export type DataTableColumnFilter =
  | DataTableTextFilter
  | DataTableSelectFilter
  | DataTableDateFilter
  | DataTableBooleanFilter
  | DataTableRangeFilter
  | DataTableDateRangeFilter
  | DataTableLookupFilter;

/**
 * A filter with no column of its own (`filterFields` of the table): a field the list does not paint
 * (customer `is_active`, a date, an amount). Order of a table's filters in the panel: the columns' own first, in column order, then `filterFields`, in theirs. They count on the funnel,
 * are sent like the others (only declared names), take `filterErrors`, filter `rows` in client mode by
 * `row[key]`, and the column chooser never offers them. One name, one control: a field whose `key` or
 * names in `filters` a column's filter (or an earlier field) already takes is left out, with a warning
 * in the console in development — the column wins.
 */
export type DataTableFilterField = DataTableColumnFilter & {
  /** Its name in `filters` (a range: `<key>_from`/`<key>_to` unless `keys`) and the row field it reads. */
  key: string;
  label: string;
};

/** The active filters by name (`v-model:filters`, `filtersChange`): `{ status: 'paid', rate_from: '5' }`.
 *  A filter without a value is absent, never `''`. */
export type DataTableFilters = Record<string, string>;

/** How a column names its record: an icon in a tile, the record's picture or the person's avatar, the column's text and
 *  a second, quieter line. */
export interface DataTableIdentity<T = Record<string, unknown>> {
  icon?: (row: T) => string | undefined;
  /** The records are people: each one's avatar, with the initials of the column's text or the photo `image` gives. */
  person?: boolean;
  /** A square thumbnail of the record (a product's photo). A row without one, or whose picture does not load, keeps
   *  the icon tile in its place, so the rows line up. */
  image?: (row: T) => string | null | undefined;
  subtitle?: (row: T) => string | number | null | undefined;
  /** `data-testid` of the second line. */
  testid?: string;
}

/** A switch for the row's own on/off state, at the start of its column's cell. Flipping it emits `toggle`; it shows
 *  `checked` again unless the change is on its way (`busy`). */
export interface DataTableColumnToggle<T = Record<string, unknown>> {
  checked: (row: T) => boolean;
  /** Accessible name, which says what flipping it does («Turn Invoicing off»). */
  label: (row: T) => string;
  disabled?: (row: T) => boolean;
  busy?: (row: T) => boolean;
  /** What its spinner says to assistive technology. */
  busyLabel?: string;
  /** Why it cannot change, or what went wrong: a small line under the cell. */
  note?: (row: T) => string | null | undefined;
  /** `danger` for a failure; muted by default. */
  noteTone?: (row: T) => 'muted' | 'danger';  /** No switch for this row (who may not change it); its note still shows. */
  hidden?: (row: T) => boolean;
}

/** Payload of `toggle`. */
export interface DataTableToggleEvent<T = Record<string, unknown>> {
  column: string;
  row: T;
  checked: boolean;
}

export interface DataTableColumn<T = Record<string, unknown>> {
  /** Field of the row, or a logical id when `format`/`cell` paint something else. */
  key: string;
  label: string;
  /** Text to paint; receives `row[key]` and the row. Without it the raw value is painted. A `tags`
   *  or a `date` cell writes its own text and takes this one for a row without labels or without a day («—»). */
  format?: (value: unknown, row: T) => string;
  /** What a client-side sort compares: e.g. a status sorted by rank. Without it a formatted column
   *  compares `row[key]` when it is data (number, boolean, Date, ISO date/time or numeric string; null
   *  last) and the painted text for anything else. */
  sortValue?: (row: T) => unknown;
  /** `right` lays out figures (an amount, a count): a figure is never cut, so a less important column leaves first. */
  align?: 'left' | 'right' | 'center';
  /** Client mode: sortable unless `false`. Server mode: only when `true` (emits `sortChange`). */
  sortable?: boolean;
  /** Name of the scoped slot that paints the cell: `{ row, value, column, detail }`, `detail` when it is painted
   *  under the opened row. */
  cell?: string;
  /** Paints the cell as the record's identity: an icon in a tile or its picture, its text and a quieter second line. */
  identity?: DataTableIdentity<T>;
  /** A switch for the row's state in this column (see `DataTableColumnToggle`). */
  toggle?: DataTableColumnToggle<T>;
  /** Starts under the row, shown when it opens, until the person puts it in the table; it still sorts. */
  hidden?: boolean;
  /** Lower stays longest when the table's box is narrow; unset is 10. Between equals, the rightmost leaves first.
   *  The first column names the row and never leaves. */
  priority?: number;
  /** The column's only width (`7rem`, `120px`): the narrowest it goes before it leaves the table. The first column
   *  takes whatever the others leave. Default by `cellType`. */
  minWidth?: string;
  /** What the cell holds; `text` by default. `identity`, `toggle` and `cell` paint their own. */
  cellType?: DataTableCellType;
  /** The labels of a `tags` cell, the ones to keep first. */
  tags?: (row: T) => readonly string[];
  /** What an `amount` cell adds under its figure: «Refunded 4,00 €». */
  secondary?: (row: T) => string | null | undefined;
  /** A control in the table's filters panel, behind the toolbar's funnel. Client mode filters `rows`; server mode
   *  emits `filtersChange`. */
  filter?: DataTableColumnFilter;
  /** The field of the list's rows a download writes for this column, when `key` is not one (`customer_name` behind a
   *  column `customer`). Default: `key`. */
  exportKey?: string;
  /** The text a download writes for each value of a closed list the column paints in words (a status, an
   *  environment), when no `select` filter of its own names them. Default: the options of its `select` filter. A yes
   *  or no is named by the values `'true'` and `'false'`, as the server matches it; the words the column shows for an
   *  empty value («Unassigned»), by `''`, which the Hub's server writes. Without them an empty value stays empty. */
  exportOptions?: DataTableFilterOption[];
  /** Only the download writes it: the table never paints it (in the table, under the row or among the columns to
   *  choose), for a datum another column already shows inside its cell (the subject under the contact). */
  exportOnly?: boolean;
}

/** A row action label: fixed text, or read from the row (it is also the accessible name unless `ariaLabel`). */
export type DataTableActionLabel<T> = string | ((row: T) => string);

export interface DataTableAction<T = Record<string, unknown>> {
  /** Id emitted in `action`. */
  id: string;
  /** Button text, or its accessible name when the action has an icon. */
  label: DataTableActionLabel<T>;
  /** The accessible name of the row's button (also its tooltip) and of its «⋮» item, when the short `label` does
   *  not say whom it affects: «Change role: Carlos Ruiz». It starts with the label, which is what voice control hears. */
  ariaLabel?: (row: T) => string;
  /** Icon name (`ion:` by default, any baked set). Icon actions are icon-only buttons unless `showLabel`. */
  icon?: string;
  /** An icon action that also paints its label, for one whose icon does not say it alone («See plans», «Retry»).
   *  The «⋮» menu always shows labels. Default: icon-only. */
  showLabel?: boolean;
  /** Its colour: `medium` (the default), `primary`, `success`, `danger` or `warning`, each in `action-tone.css`. */
  color?: string;
  /** Applies to the row but cannot be taken now: greyed out. */
  disabled?: (row: T) => boolean;
  /** In progress for the row: spinner instead of the icon, and disabled. */
  loading?: (row: T) => boolean;
  /** Does not apply to the row: not rendered. */
  hidden?: (row: T) => boolean;
  /** The row's main action («Open», «Pay»): it takes a button first. */
  pinned?: boolean;
  /** A delicate action («Transfer ownership»): never a button, always inside «⋮». */
  menuOnly?: boolean;
}

/** Payload of `action`. */
export interface DataTableActionEvent<T = Record<string, unknown>> {
  actionId: string;
  row: T;
}

export interface DataTableActionSlot<T = Record<string, unknown>> {
  action: DataTableAction<T>;
}

export interface DataTableActionCell<T = Record<string, unknown>> {
  items: DataTableActionSlot<T>[];
  menu: DataTableAction<T>[];
}

/** The highlighted button of the toolbar (emits `primaryAction`). */
export interface DataTablePrimaryAction {
  /** Its accessible name and tooltip; painted only with `showLabel`. */
  label: string;
  /** Icon name, `add` by default. */
  icon?: string;
  /** Paint the label beside the icon: only for an action whose icon does not say it alone. */
  showLabel?: boolean;
}

/** What the footer calls the rows («4 businesses»): the noun for one and for many, or a function
 *  of the count that returns the noun (an i18n plural). Without it, «record(s)». */
export type DataTableEntityLabel = { one: string; many: string } | ((count: number) => string);

export type DataTableRowKey<T> = (keyof T & string) | ((row: T) => string);

/** Every human text of the table chrome (`{n}`, `{from}`, `{to}` are filled in by the table; a text with
 *  `|` forms, «{n} row | {n} rows», is singular or plural by `{n}`, as in vue-i18n). */
export type DataTableLabels = Record<keyof typeof en.dataTable, string>;

export type DataTableLabelKey = keyof DataTableLabels;
