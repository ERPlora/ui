import { missingOf } from '../FormModal/missingFields';
import type { MissingFields } from '../FormModal/types';
import type { OperationFieldValue, OperationFormField, OperationFormModel, OperationFormOption } from './types';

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
  /** For `FormModal`'s `missing`: the required fields that are empty in `values`, or not in them yet. */
  missing(values: Readonly<Record<string, unknown>>): MissingFields;
  /** A new form: each field with its default; without one, a switch off and anything else empty. */
  blank(): Record<string, OperationFieldValue>;
  /** What is sent of `values`: each text without the spaces around it, and no number, day or choice left empty. */
  sent(values: Readonly<Record<string, OperationFieldValue | undefined>>): Record<string, OperationFieldValue>;
}

const orNone = (value: number | null | undefined): number | undefined => value ?? undefined;

function blankOf(field: OperationFormField): OperationFieldValue {
  if (field.default !== null) return typeof field.default === 'boolean' ? field.default : String(field.default);
  return field.kind === 'switch' ? false : '';
}

const isText = (field: OperationFormField | undefined): boolean => !field || field.kind === 'text';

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
      missingOf(Object.fromEntries([...byName.values()].filter((one) => one.required).map(({ name }) => [name, values[name]]))),
    blank: () => Object.fromEntries([...byName.values()].map((one) => [one.name, blankOf(one)])),
    sent: (values) =>
      Object.fromEntries(
        Object.entries(values).flatMap(([name, value]): [string, OperationFieldValue][] => {
          if (value === undefined) return [];
          if (typeof value === 'boolean') return [[name, value]];
          return isText(field(name)) || value.trim() !== '' ? [[name, value.trim()]] : [];
        }),
      ),
  };
}
