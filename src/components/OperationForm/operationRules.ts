import { pageLocale, readFigure, serverWhole } from '../DecimalInput/figure';
import type { Money } from '../format';
import { missingOf } from '../FormModal/missingFields';
import type { MissingFields } from '../FormModal/types';
import { parseMoney } from '../MoneyInput/money';
import type { OperationFieldValue, OperationFormField, OperationFormModel, OperationFormOption, OperationSentValue } from './types';

/** How the figures of a form are read: in the language of the page, and its amounts in the money they are in. */
export interface OperationSentOptions {
  locale?: string;
  money?: Money;
}

/** What the server judges each datum of an operation by, read from its model: a form with a layout of its own reads its
 *  required fields, limits and options here instead of writing them again. Without a model yet, nothing is required nor
 *  limited: the server still judges what is sent. */
export interface OperationRules {
  names(): string[];
  field(name: string): OperationFormField | undefined;
  required(name: string): boolean;
  minLength(name: string): number | undefined;
  maxLength(name: string): number | undefined;
  minimum(name: string): number | undefined;
  maximum(name: string): number | undefined;
  options(name: string): readonly OperationFormOption[];
  /** For `FormModal`'s `missing`: the required fields, and the texts the server takes at least a character of, that are
   *  empty in `values`, or not in them yet. */
  missing(values: Readonly<Record<string, unknown>>): MissingFields;
  /** A new form: each field with its default; without one, a switch off and anything else empty. */
  blank(): Record<string, OperationFieldValue>;
  /** What is sent of `values`: each text without the spaces around it; a number with its thousands and an amount in
   *  minor units, as the server reads them (what is no figure, as typed, for the server to say why); and no number,
   *  amount, day, choice or record left empty. */
  sent(values: Readonly<Record<string, OperationFieldValue | undefined>>, options?: OperationSentOptions): Record<string, OperationSentValue>;
}

const orNone = (value: number | null | undefined): number | undefined => value ?? undefined;

function blankOf(field: OperationFormField): OperationFieldValue {
  if (field.default !== null) return typeof field.default === 'boolean' ? field.default : String(field.default);
  return field.kind === 'switch' ? false : '';
}

const TEXTS = new Set(['text', 'textarea', 'email', 'phone']);
const isText = (field: OperationFormField | undefined): boolean => !field || TEXTS.has(field.kind);
/** Whether a field of `values` cannot go empty: a required one, or a text the server takes at least a character of (a
 *  record, a choice or a number left empty is not sent). */
const mustFill = (field: OperationFormField, values: Readonly<Record<string, unknown>>): boolean =>
  field.required || (isText(field) && (field.min_length ?? 0) > 0 && field.name in values);

/** A figure as the server reads it: its number, or what was typed when it is none. */
function figureOf(field: OperationFormField | undefined, typed: string, options: OperationSentOptions): OperationSentValue | null {
  const locale = options.locale ?? pageLocale();
  if (field?.kind === 'integer') return serverWhole(typed, locale);
  if (field?.kind === 'money') {
    const read = parseMoney(typed, { money: options.money });
    return read.ok ? read.cents : typed;
  }
  const read = readFigure(typed, locale);
  return read.ok ? read.value : typed;
}

function sentOne(field: OperationFormField | undefined, value: OperationFieldValue, options: OperationSentOptions): OperationSentValue | null {
  if (typeof value === 'boolean') return value;
  const typed = value.trim();
  if (isText(field)) return typed;
  if (typed === '') return null;
  return field && ['integer', 'number', 'money'].includes(field.kind) ? figureOf(field, typed, options) : typed;
}

export function operationRules(model: OperationFormModel | null | undefined): OperationRules {
  const byName = new Map((model?.fields ?? []).map((field) => [field.name, field]));
  const field = (name: string) => byName.get(name);
  return {
    names: () => [...byName.keys()],
    field,
    required: (name) => field(name)?.required ?? false,
    minLength: (name) => orNone(field(name)?.min_length),
    maxLength: (name) => orNone(field(name)?.max_length),
    minimum: (name) => orNone(field(name)?.minimum),
    maximum: (name) => orNone(field(name)?.maximum),
    options: (name) => field(name)?.options ?? [],
    missing: (values) =>
      missingOf(Object.fromEntries([...byName.values()].filter((one) => mustFill(one, values)).map(({ name }) => [name, values[name]]))),
    blank: () => Object.fromEntries([...byName.values()].map((one) => [one.name, blankOf(one)])),
    sent: (values, options = {}) =>
      Object.fromEntries(
        Object.entries(values).flatMap(([name, value]): [string, OperationSentValue][] => {
          const sent = value === undefined ? null : sentOne(field(name), value, options);
          return sent === null ? [] : [[name, sent]];
        }),
      ),
  };
}
