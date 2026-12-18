import type { ColumnPlacement } from './columnFit';
import type { DataTableSortDir } from './types';

/** The shape of vue-router's `route.query`, so this module does not depend on the router. */
export type RouteQueryValue = string | null | undefined | (string | null)[];
export type RouteQuery = Record<string, RouteQueryValue>;

export interface TableQueryState {
  search: string;
  sort: string;
  dir: DataTableSortDir;
  filters: Record<string, string>;
  /** Starts at 1. */
  page: number;
  size: number;
  /** In the order the person chose them. */
  columns: Record<string, ColumnPlacement>;
  expanded: string | null;
  open: string | null;
  modal: string | null;
}

export interface TableQueryConfig {
  /** What the table starts with. A filter of `filters` that the person takes away is written empty (`status=`): left
   *  out, it would come back on a reload. */
  defaults: { sort: string; dir: DataTableSortDir; size: number; filters?: Readonly<Record<string, string>> };
  pageSizes: readonly number[];
  /** Each filter travels under its own field name: `status=active`, `date_from=gte:2026-01-01`. */
  filterNames: readonly string[];
  columnKeys: readonly string[];
  /** The columns the table sorts by: an address that sorts by another one reads as the default sort. */
  sortKeys: readonly string[];
  /** Prefix for a second table on the same route: `slots.page=2`. */
  key?: string;
  /** The parameter that opens a record; a screen may keep its own, such as `conversation`. */
  openParam?: string;
}

const RESERVED = ['search', 'sort', 'dir', 'page', 'size', 'columns', 'expanded', 'open', 'modal'];
const DIRS: readonly DataTableSortDir[] = ['asc', 'desc'];
/** Opening or closing a record or a dialog is a step the back button undoes; any other change, opening a row
 *  included, replaces the current one. */
const HISTORY_STEPS = ['open', 'modal'] as const;

/** Reads the table's state from the address; a missing or invalid value gives its default. PURE. */
export function parseQuery(query: RouteQuery, config: TableQueryConfig): TableQueryState {
  const names = namesOf(config);
  const read = (param: string) => single(query, names.prefixed(param));
  const { defaults } = config;
  return {
    search: read('search')?.trim() ?? '',
    sort: oneOf(read('sort'), config.sortKeys) ?? defaults.sort,
    dir: oneOf(read('dir'), DIRS) ?? defaults.dir,
    filters: decodeFilters(config, read),
    page: positiveInteger(read('page')) ?? 1,
    size: oneOf(positiveInteger(read('size')), config.pageSizes) ?? defaults.size,
    columns: decodeColumns(read('columns'), config.columnKeys),
    expanded: read('expanded') || null,
    open: read(names.open) || null,
    modal: read('modal') || null,
  };
}

/** A new query with the table's state written in and every other parameter kept as it was; what equals its
 *  default is left out. PURE. */
export function writeQuery(query: RouteQuery, state: TableQueryState, config: TableQueryConfig): RouteQuery {
  const names = namesOf(config);
  const next: RouteQuery = Object.fromEntries(Object.entries(query).filter(([name]) => !names.owned.has(name)));
  for (const [param, value] of encode(state, config, names.open)) next[names.prefixed(param)] = value;
  return next;
}

export function changeKind(before: TableQueryState, after: TableQueryState): 'push' | 'replace' {
  return HISTORY_STEPS.some((field) => before[field] !== after[field]) ? 'push' : 'replace';
}

/** Back to page 1 when the search, the sort, the filters or the page size change. PURE. */
export function resetPageOnChange(before: TableQueryState, after: TableQueryState): TableQueryState {
  const narrowed =
    before.search.trim() !== after.search.trim() ||
    before.sort !== after.sort ||
    before.dir !== after.dir ||
    before.size !== after.size ||
    !sameFilters(before.filters, after.filters);
  return narrowed ? { ...after, page: 1 } : after;
}

interface Names {
  open: string;
  prefixed: (param: string) => string;
  /** Every parameter the table reads and writes, prefixed. */
  owned: ReadonlySet<string>;
}

function namesOf(config: TableQueryConfig): Names {
  const open = config.openParam ?? 'open';
  const clash = config.filterNames.find((name) => RESERVED.includes(name) || name === open);
  if (clash !== undefined) throw new Error(`DataTable query: the filter "${clash}" uses a reserved parameter name`);
  const prefixed = (param: string) => (config.key ? `${config.key}.${param}` : param);
  const params = [...RESERVED.filter((param) => param !== 'open'), open, ...config.filterNames];
  return { open, prefixed, owned: new Set(params.map(prefixed)) };
}

/** The non-default values, under their unprefixed names. */
function encode(state: TableQueryState, config: TableQueryConfig, openParam: string): [string, string][] {
  const { defaults } = config;
  const offeredSize = state.size !== defaults.size && config.pageSizes.includes(state.size);
  const order: [string, string][] = [
    ['search', state.search.trim()],
    ['sort', state.sort === defaults.sort ? '' : state.sort],
    ['dir', state.dir === defaults.dir ? '' : state.dir],
  ];
  const rest: [string, string][] = [
    ['page', state.page > 1 ? String(state.page) : ''],
    ['size', offeredSize ? String(state.size) : ''],
    ['columns', encodeColumns(state.columns, config.columnKeys)],
    ['expanded', state.expanded ?? ''],
    [openParam, state.open ?? ''],
    ['modal', state.modal ?? ''],
  ];
  const written = ([, value]: [string, string]) => value !== '';
  return [...order.filter(written), ...encodeFilters(state.filters, config), ...rest.filter(written)];
}

/** The filters that are not the starting ones, and a starting one taken away as an empty value. */
function encodeFilters(filters: Readonly<Record<string, string>>, { filterNames, defaults }: TableQueryConfig): [string, string][] {
  const value = (from: Readonly<Record<string, string>>, name: string) => ownValue(from, name) ?? '';
  return filterNames
    .filter((name) => value(filters, name) !== value(defaults.filters ?? {}, name))
    .map((name) => [name, value(filters, name)]);
}

/** `price,-sku`: in the table, then under the row. */
function encodeColumns(columns: Readonly<Record<string, ColumnPlacement>>, keys: readonly string[]): string {
  return Object.entries(columns)
    .filter(([key]) => keys.includes(key))
    .map(([key, placement]) => (placement === 'row' ? `-${key}` : key))
    .join(',');
}

function decodeColumns(raw: string | undefined, keys: readonly string[]): Record<string, ColumnPlacement> {
  const columns: Record<string, ColumnPlacement> = {};
  for (const token of raw ? raw.split(',') : []) {
    const key = token.replace(/^-/, '');
    if (keys.includes(key) && !Object.hasOwn(columns, key)) columns[key] = token.startsWith('-') ? 'row' : 'table';
  }
  return columns;
}

function decodeFilters({ filterNames, defaults }: TableQueryConfig, read: (param: string) => string | undefined): Record<string, string> {
  const filters: Record<string, string> = {};
  for (const name of filterNames) {
    const value = read(name) ?? ownValue(defaults.filters ?? {}, name);
    if (value) filters[name] = value;
  }
  return filters;
}

function sameFilters(a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): boolean {
  const active = (filters: Readonly<Record<string, string>>) => Object.entries(filters).filter(([, value]) => value);
  const left = active(a);
  return left.length === active(b).length && left.every(([key, value]) => ownValue(b, key) === value);
}

/** Only a plain string: an array or a null in the address is not a value the table understands. */
function single(query: RouteQuery, name: string): string | undefined {
  const value = ownValue(query, name);
  return typeof value === 'string' ? value : undefined;
}

function ownValue<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function oneOf<T>(value: unknown, options: readonly T[]): T | undefined {
  return options.find((option) => option === value);
}

function positiveInteger(raw: string | undefined): number | undefined {
  return raw !== undefined && /^[1-9]\d*$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : undefined;
}
