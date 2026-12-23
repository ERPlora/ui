/** `md`: the 480px dialog; `sm`: 420px, for short confirmations; `lg`: 640px, for windows that are mostly reading;
 *  `xl`: 920px, for a form in two columns. */
export type FormModalSize = 'sm' | 'md' | 'lg' | 'xl';

/** Below 640px: `sheet`, from the bottom as tall as its content (forms); `card`, the centred card
 *  of every width (confirmations, ConfirmDialog); `fullscreen`, the whole screen (long forms). */
export type FormModalPhoneLayout = 'sheet' | 'card' | 'fullscreen';

/** `alertdialog` for consequential confirmations (ConfirmDialog). */
export type FormModalRole = 'dialog' | 'alertdialog';

/**
 * The error a command left (`useCommand().error`, an `ApiError` of `@erplora/ui/sdk`), or anything
 * shaped like it: its `message` goes on top of the form and its `fields` (a 422) to the fields.
 */
export interface FormModalError {
  message: string;
  code?: string;
  status?: number;
  fields?: Readonly<Record<string, string>>;
}

/** The fields the form still needs, by the name their mark goes by (`fieldErrors.<name>`), in the order they are shown:
 *  the names alone, each marked «Fill in this field.», or with the words the page has for each. */
export type MissingFields = readonly string[] | Readonly<Record<string, string>>;

/** Props of the default (fields) slot. */
export interface FormModalFieldsSlotProps {
  /** Per-field messages of the last error (`{}` without them), but those of the fields the person has
   *  changed since (ui#89): `:error-text="fieldErrors.email"`. */
  fieldErrors: Readonly<Record<string, string>>;
  pending: boolean;
}

/** Props of the `footer` slot, to lay out other buttons with the same behaviour. */
export interface FormModalFooterSlotProps {
  submit: () => void;
  cancel: () => void;
  pending: boolean;
}
