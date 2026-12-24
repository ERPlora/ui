// What a table with a list query hands the project: the request of a download («Download» of its toolbar), and the
// props of each piece the project mounts in its toolbar.
import type { Component, Ref } from 'vue';

import { filterKeys } from './model';
import type { DataTableColumn, DataTableFilterField, DataTableFilters } from './types';

/** The list's read operation and what the page sends it now: filters, search and sort, never the page. */
export interface DataTableListQuery {
  operation: string;
  params: Record<string, unknown>;
}

/** The list a table shows, as `useServerTable` gives it: its list query is what «Download» and the project's pieces read. */
export interface DataTableLink {
  readonly listQuery: Readonly<Ref<DataTableListQuery | undefined>>;
}

export type DataTableExportFormat = 'xlsx' | 'pdf' | 'csv';

export interface DataTableExportColumn {
  /** The field of the rows written in this column. */
  key: string;
  /** Its header, as the person reads it. */
  label: string;
  /** The text of each value of a closed list (a status), by value. */
  options?: Record<string, string>;
}

/** What `exportList` of the shell receives: the whole list, as filtered, searched and sorted, in one file. */
export interface DataTableExportRequest {
  operation: string;
  params: Record<string, unknown>;
  format: DataTableExportFormat;
  /** The table's title (`''` without one). */
  title: string;
  columns: DataTableExportColumn[];
  /** The filters of the list and those applied, as its pieces get them: to say on the file how it was filtered. */
  filterColumns: readonly DataTableColumn<never>[];
  filters: DataTableFilters;
}

/** The props of a piece of the project's toolbar (`createShell({ chrome: { tableTools } })`). */
export interface DataTableToolProps {
  listQuery: DataTableListQuery;
  title: string;
  /** The filters of the list (its columns' own, then `filterFields`, then `screenFilters`), each as a column with its
   *  `filter`. */
  filterColumns: readonly DataTableColumn<never>[];
  /** The filters applied now, by name. */
  filters: DataTableFilters;
}

/** What the toolbar's list tools take from the table. */
export interface DataTableListTools {
  listQuery?: DataTableListQuery;
  exportList?: (request: DataTableExportRequest) => Promise<void>;
  pieces: readonly Component[];
  title: string;
  columns: readonly DataTableColumn<never>[];
  filterColumns: readonly DataTableColumn<never>[];
  filters: DataTableFilters;
  importable: boolean;
  importing: boolean;
}

function optionTexts<T>(column: DataTableColumn<T>): Record<string, string> | undefined {
  const filter = column.filter;
  const options = column.exportOptions ?? (filter?.type === 'select' ? filter.options : undefined);
  if (!options?.length) return undefined;
  return Object.fromEntries(options.map((option) => [option.value, option.label]));
}

/** Every column of the table, those under the row too, but not a column of controls. */
export function exportColumns<T>(columns: readonly DataTableColumn<T>[]): DataTableExportColumn[] {
  return columns
    .filter((column) => column.cellType !== 'actions')
    .map((column) => {
      const options = optionTexts(column);
      return { key: column.exportKey ?? column.key, label: column.label, ...(options ? { options } : {}) };
    });
}

/** The filters the list's tools say: the table's own and those its screen sets outside it (`screenFilters`), whose values
 *  are the ones the list is asked with. A name the table offers too stays its own filter, with that value. */
export function filtersOfTheList<T>(
  own: { filterColumns: readonly DataTableColumn<T>[]; filters: DataTableFilters },
  screen: readonly DataTableFilterField[] | undefined,
  asked: Record<string, unknown> | undefined,
): { filterColumns: readonly DataTableColumn<T>[]; filters: DataTableFilters } {
  if (!screen?.length) return own;
  const offered = new Set(own.filterColumns.flatMap(filterKeys));
  const outside = screen.map((field): DataTableColumn<T> => ({ key: field.key, label: field.label, filter: field }));
  const set = outside.flatMap(filterKeys).flatMap((name) => {
    const value = asked?.[name];
    return value === undefined || value === null || value === '' ? [] : [[name, String(value)]];
  });
  return {
    filterColumns: [...own.filterColumns, ...outside.filter((column) => !filterKeys(column).some((name) => offered.has(name)))],
    filters: { ...own.filters, ...Object.fromEntries(set) },
  };
}

export function exportRequest(
  query: DataTableListQuery,
  format: DataTableExportFormat,
  table: Pick<DataTableListTools, 'title' | 'columns' | 'filterColumns' | 'filters'>,
): DataTableExportRequest {
  return {
    operation: query.operation,
    params: { ...query.params },
    format,
    title: table.title,
    columns: exportColumns(table.columns),
    filterColumns: table.filterColumns,
    filters: { ...table.filters },
  };
}

/** How many tools the toolbar offers: «Download» (a list query and the project's `exportList`), «Import» and each piece. */
export function toolCount(tools: DataTableListTools): number {
  return Number(!!tools.listQuery && !!tools.exportList) + Number(tools.importable) + tools.pieces.length;
}
