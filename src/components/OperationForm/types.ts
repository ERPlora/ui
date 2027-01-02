// The form of an operation as the server describes it from the operation's own model: each datum it takes in the order
// the model declares them, said in the person's language, with the rules the server judges it by.

/** The control a datum is typed with. */
export type OperationFormKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'integer'
  | 'number'
  | 'money'
  | 'date'
  | 'time'
  | 'datetime'
  | 'choice'
  | 'switch'
  | 'reference';

export interface OperationFormOption {
  value: string;
  label: string;
}

/** Where the record a datum names is searched: the list of its records, which takes a `search`; `value` is the datum of
 *  each row that is sent and `label` the one that names it. */
export interface OperationFormSearch {
  read: string;
  value: string;
  label: string;
}

export interface OperationFormField {
  name: string;
  label: string;
  kind: OperationFormKind;
  required: boolean;
  min_length: number | null;
  max_length: number | null;
  minimum: number | null;
  maximum: number | null;
  /** The values of a closed list, in the server's order. */
  options: OperationFormOption[];
  /** An example of what goes in it; `''` without one. */
  placeholder: string;
  default: string | number | boolean | null;
  /** What is said under it; `''` without it. */
  hint: string;
  search: OperationFormSearch | null;
}

export interface OperationFormModel {
  operation: string;
  fields: OperationFormField[];
}

/** What a form holds of a field: a text (a number, an amount and a day as typed) or a switch. */
export type OperationFieldValue = string | boolean;

/** What is sent of a field: a number and an amount as the server reads them, anything else as the form holds it. */
export type OperationSentValue = string | number | boolean;
