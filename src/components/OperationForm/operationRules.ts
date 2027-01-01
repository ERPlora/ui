import { missingOf } from '../FormModal/missingFields';
import type { MissingFields } from '../FormModal/types';
import type { OperationFormField, OperationFormModel, OperationFormOption } from './types';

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
}

const orNone = (value: number | null | undefined): number | undefined => value ?? undefined;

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
  };
}
