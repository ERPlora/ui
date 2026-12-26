import { computed, ref, watch } from 'vue';

import { serverDecimal } from '../DecimalInput/decimal';
import { serverWhole } from '../DecimalInput/figure';
import { useComponentLocale } from '../locale';
import type { LabelParams } from './labels';
import { filterKeys } from './model';
import type { DataTableColumn, DataTableFilterOption, DataTableFilters, DataTableLabelKey } from './types';

/** A range that steps by whole numbers (a count, minutes). */
function wholeRange<T>(column: DataTableColumn<T>): boolean {
  const filter = column.filter;
  return filter?.type === 'range' && !filter.amount && filter.step !== undefined && Number.isInteger(filter.step);
}

/** The box of a numeric range's end: a text box, never a number box, which drops the comma a person types in Spanish
 *  on a device in English; the number keyboard when the range steps by whole numbers. A date range's ends are day
 *  fields. */
function endBox<T>(column: DataTableColumn<T>): Record<string, string> {
  return { type: 'text', inputmode: wholeRange(column) ? 'numeric' : 'decimal' };
}

/** An end of a range that is not an amount, as the server reads it: a whole number with the thousands of `locale`
 *  («1.000» in Spanish is a thousand), any other figure with either decimal mark («5,2» → «5.2»); what is no figure,
 *  as typed. */
function rangeFigure(value: string, whole: boolean, locale: string): string {
  if (!whole) return serverDecimal(value) ?? value;
  const read = serverWhole(value, locale);
  return read === null ? value : String(read);
}

/** `draft` with each end of a range that is not an amount as the server reads it (`rangeFigure`); an amount as typed,
 *  for the page to read. */
function figuresOfRanges<T>(columns: DataTableColumn<T>[], draft: DataTableFilters, locale: string): DataTableFilters {
  const ranges = columns.filter((column) => column.filter?.type === 'range' && !column.filter.amount);
  const whole = new Map(ranges.flatMap((column) => filterKeys(column).map((name) => [name, wholeRange(column)] as const)));
  return Object.fromEntries(Object.entries(draft).map(([name, value]) => [name, whole.has(name) ? rangeFigure(value, whole.get(name) === true, locale) : value]));
}

/** What the server refused (`filterErrors`), as the message of a form field: under its filter's control and on the
 *  funnel, gone while it is corrected in the panel, back once the panel closes with the same value applied. */
function useRefusedFilters(source: { filterErrors: () => Record<string, string> | undefined; applied: () => DataTableFilters }) {
  /** Filters corrected in the panel since the last `filterErrors`, with the value applied that their message judged. */
  const answeredErrors = ref(new Map<string, string | undefined>());
  watch(
    source.filterErrors,
    () => {
      answeredErrors.value = new Map();
    },
    { deep: true },
  );
  /** The message under a filter's control, unless it is being corrected. */
  function errorOf(name: string): string | undefined {
    return answeredErrors.value.has(name) ? undefined : source.filterErrors()?.[name]?.trim() || undefined;
  }
  /** Ionic paints `error-text` only on a control marked invalid and touched. */
  const invalidMark = (name: string) => ({ 'ion-invalid': !!errorOf(name), 'ion-touched': !!errorOf(name) });
  const refused = computed(() => Object.keys(source.filterErrors() ?? {}).some((name) => !!errorOf(name)));
  function answerError(name: string): void {
    if (source.filterErrors()?.[name] && !answeredErrors.value.has(name)) answeredErrors.value = new Map(answeredErrors.value).set(name, source.applied()[name]);
  }
  /** The panel closed, applied or not: a filter still applied with the value its message judged says it again, as a
   *  form field does at each submit; one applied with another value waits for the page's answer about it. */
  function settleAnswers(): void {
    const applied = source.applied();
    answeredErrors.value = new Map([...answeredErrors.value].filter(([name, judged]) => applied[name] !== judged));
  }
  return { errorOf, invalidMark, refused, answerError, settleAnswers };
}

/** What a column filter's control paints besides its value, in the filters panel:
 *  its name, its choices, the boxes of a range's ends, the label of the value a lookup holds, and what the
 *  server refused (`useRefusedFilters`). */
export function useFilterControls<T extends object>(source: {
  filterErrors: () => Record<string, string> | undefined;
  /** The filters applied: the values `filterErrors` judges. */
  applied: () => DataTableFilters;
  label: (key: DataTableLabelKey, params?: LabelParams) => string;
}) {
  const label = source.label;
  const locale = useComponentLocale();
  const rangeFigures = (columns: DataTableColumn<T>[], draft: DataTableFilters): DataTableFilters => figuresOfRanges(columns, draft, locale.value);
  /** The name of a column's (single) filter in `filters`. */
  const filterName = (column: DataTableColumn<T>): string => filterKeys(column)[0] ?? column.key;
  const { errorOf, invalidMark, refused, answerError, settleAnswers } = useRefusedFilters(source);
  /** A yes/no's choices, after «All». */
  const YES_NO = computed<DataTableFilterOption[]>(() => [
    { value: 'true', label: label('filterYes') },
    { value: 'false', label: label('filterNo') },
  ]);
  const choicesOf = (column: DataTableColumn<T>): DataTableFilterOption[] =>
    column.filter?.type === 'boolean' ? YES_NO.value : column.filter?.type === 'select' ? (column.filter.options ?? []) : [];
  /** The label of the value a lookup holds: the one picked here, else the page's `selected`, else none. */
  const lookupPicks = ref<Record<string, DataTableFilterOption>>({});
  function lookupLabel(column: DataTableColumn<T>, value: string | undefined): string | undefined {
    if (!value || column.filter?.type !== 'lookup') return undefined;
    const picked = lookupPicks.value[filterName(column)];
    if (picked?.value === value) return picked.label;
    return column.filter.selected?.value === value ? column.filter.selected.label : undefined;
  }
  function rememberPick(name: string, value: string, text: string): void {
    if (value) lookupPicks.value = { ...lookupPicks.value, [name]: { value, label: text } };
  }
  /** A range's two ends: their names, their hints and their accessible names. */
  function rangeEnds(column: DataTableColumn<T>): Array<{ name: string; hint: string; named: string }> {
    const [from, to] = filterKeys(column);
    return [
      { name: from, hint: label('filterFrom'), named: label('filterFromOf', { label: column.label }) },
      { name: to, hint: label('filterTo'), named: label('filterToOf', { label: column.label }) },
    ];
  }

  return { filterName, errorOf, invalidMark, refused, answerError, settleAnswers, choicesOf, lookupLabel, rememberPick, endBox, rangeEnds, rangeFigures };
}

/** One table's filter controls state, handed to the parts that paint its filters. */
export type FilterControls<T extends object> = ReturnType<typeof useFilterControls<T>>;
