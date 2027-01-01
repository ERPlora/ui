// The form of an operation as the server describes it from the operation's own model: each datum it takes in the order
// the model declares them, said in the person's language, with the rules the server judges it by.

/** The control a datum is typed with. */
export type OperationFormKind = 'text' | 'integer' | 'number' | 'date' | 'time' | 'datetime' | 'choice' | 'switch';

export interface OperationFormOption {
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
}

export interface OperationFormModel {
  operation: string;
  fields: OperationFormField[];
}

/** What a form holds of a field: a text (a number and a day as typed) or a switch. */
export type OperationFieldValue = string | boolean;
