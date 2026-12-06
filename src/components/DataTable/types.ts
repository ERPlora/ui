import type en from './locales/en.json';

export type DataTableView = 'table' | 'cards';

export type DataTableSortDir = 'asc' | 'desc';

/** What a cell holds: text, or controls of its own (`actions`), where a tap never opens the row. */
export type DataTableCellType = 'text' | 'actions';

/** Payload of `sortChange` (server mode). */
export interface DataTableSort {
  sort: string;
  dir: DataTableSortDir;
}

/**
 * How much a column matters when the table's box is narrow. `low` (a secondary column: a web
 * address, a role, a last access) is the first thing the list gives up when it does not fit its box;
 * it stays offered in the column chooser and is still a field of the cards. `high` (the column that
 * names the row) and `normal` are never given up for width.
 */
export type DataTableColumnPriority = 'high' | 'normal' | 'low';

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
 * (customer `is_active`, a date, an amount). Order of a table's filters, in the panel and in the filter
 * row: the columns' own first, in column order, then `filterFields`, in theirs. They count on the funnel,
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

/** How a column names its record: an icon in a tile, the column's text and a second, quieter line. */
export interface DataTableIdentity<T = Record<string, unknown>> {
  icon: (row: T) => string | undefined;
  subtitle?: (row: T) => string | number | null | undefined;
  /** `data-testid` of the second line. */
  testid?: string;
}

/** A switch for the row's own on/off state, in its column: at the start of the cell in the list and at the end of
 *  the card's head. Flipping it emits `toggle`; it shows `checked` again unless the change is on its way (`busy`). */
export interface DataTableColumnToggle<T = Record<string, unknown>> {
  checked: (row: T) => boolean;
  /** Accessible name, which says what flipping it does («Turn Invoicing off»). */
  label: (row: T) => string;
  disabled?: (row: T) => boolean;
  busy?: (row: T) => boolean;
  /** What its spinner says to assistive technology. */
  busyLabel?: string;
  /** Why it cannot change, or what went wrong: a small line under the cell, a line of the card. */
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
  /** Text to paint; receives `row[key]` and the row. Without it the raw value is painted. */
  format?: (value: unknown, row: T) => string;
  /** What a client-side sort compares: e.g. a status sorted by rank. Without it a formatted column
   *  compares `row[key]` when it is data (number, boolean, Date, ISO date/time or numeric string; null
   *  last) and the painted text for anything else. */
  sortValue?: (row: T) => unknown;
  align?: 'left' | 'right' | 'center';
  /** Client mode: sortable unless `false`. Server mode: only when `true` (emits `sortChange`). */
  sortable?: boolean;
  /** Name of the scoped slot (`{ row, value, column }`) that paints the cell, list and cards. In the list its
   *  boxes sit side by side while the row has room and wrap under each other when it has not. */
  cell?: string;
  /** Paints the cell as the record's identity (list, and the head of its card); it takes the widest share of the row. */
  identity?: DataTableIdentity<T>;
  /** Icon of the field's line on a card, in place of its name (left for screen readers). Without it the name leads the value. */
  cardIcon?: string;
  /** A switch for the row's state in this column (see `DataTableColumnToggle`). */
  toggle?: DataTableColumnToggle<T>;
  /** Not painted until the person picks it in the column chooser; it still sorts. */
  hidden?: boolean;
  /** CSS track of the column in the list (`8rem`, `minmax(8rem,1fr)`…). Default `minmax(5.5rem,1fr)`, and
   *  `minmax(10rem,1.4fr)` for an `identity` or `high` column, so the name is the last text to be cut. In a row with
   *  no room for every text, a short column of plain text gives up what it has to spare before another one is cut. */
  width?: string;
  /** The narrowest this column goes (`10.5rem`), for one whose content must keep some of its text: the
   *  list gives up the next step of its ladder rather than cut it under this. Default `5.5rem`. Ignored with `width`. */
  minWidth?: string;
  /** What the cell holds; `text` by default. */
  cellType?: DataTableCellType;
  /** Pins the column to the end edge, like the row actions column. */
  pinned?: 'end';
  /** Default `normal`. */
  priority?: DataTableColumnPriority;
  /** A control in the table's filter row, or in its filters panel with `filterable`. Client mode filters
   *  `rows`; server mode emits `filtersChange`. */
  filter?: DataTableColumnFilter;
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
  /** An icon action that also paints its label in the list, for one whose icon does not say it alone
   *  («See plans», «Retry»). The card's main button and the «⋮» menu always show labels. Default: icon-only. */
  showLabel?: boolean;
  /** Theme tone (`danger`, `primary`…), painted from its `--ion-color-*` token. Default `medium`. */
  color?: string;
  /** Applies to the row but cannot be taken now: greyed out. */
  disabled?: (row: T) => boolean;
  /** In progress for the row: spinner instead of the icon, and disabled. */
  loading?: (row: T) => boolean;
  /** Does not apply to the row: not rendered. */
  hidden?: (row: T) => boolean;
  /** The row's main action («Open», «Pay»): the card's main button, and a list button when the others fold into «⋮». */
  pinned?: boolean;
  /** A delicate action («Transfer ownership»): never a button, always inside «⋮» (list and cards). */
  menuOnly?: boolean;
}

/** Payload of `action`. */
export interface DataTableActionEvent<T = Record<string, unknown>> {
  actionId: string;
  row: T;
}

export interface DataTableActionSlot<T = Record<string, unknown>> {
  action: DataTableAction<T>;
  /** The card's main button: full width, with its text. */
  primary?: boolean;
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
