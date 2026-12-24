import { isAbout, NON_FIELD_ERRORS } from './refusedNames';
import type { FormModalError } from './types';

/** The fields a page puts in the slot. Ionic's own say who they are on their host. */
export const FIELD_HOSTS = 'ion-input, ion-textarea, ion-select, ion-checkbox, ion-toggle, ion-radio-group, ion-range';
/** Every control a person changes, Ionic's and the native ones. */
export const CONTROLS = `${FIELD_HOSTS}, input, select, textarea`;
type FieldHost = Element & { name?: unknown; errorText?: unknown };

/** A native field's `name`, or an Ionic one's (it hands it to its native input). */
export function nameOf(el: Element): string | null {
  const name = (el as FieldHost).name;
  return typeof name === 'string' && name ? name : null;
}

/** The controls whose `name` says which refused field a change is about; a group says it by `useGroupChange`. */
const NAMED = `${CONTROLS}, fieldset, output`;

/** The names the controls of the form carry. */
export const namesIn = (root: Element): Set<string | null> => new Set([...root.querySelectorAll(NAMED)].map(nameOf));

/** Whether a control of the form is the refused `key`, so changing it is what corrects it. */
export const hasItsOwnControl = (root: Element, key: string): boolean =>
  [...namesIn(root)].some((name) => name !== null && isAbout(key, name));

/** What an Ionic field shows under it: Ionic Vue sets `error-text` as the element's property. */
export function shownMessageOf(el: Element): string | null {
  const shown = (el as FieldHost).errorText;
  return typeof shown === 'string' && shown ? shown : null;
}

/** Ionic hides a field's `error-text` unless the field is in this state. */
export const PAINTS_ITS_MESSAGE = '.ion-invalid.ion-touched';
/** Text that says nothing of a page's own: the refusal's notice (FormModal's banner, SettingsFormFooter's red one),
 *  and the Ionic fields, which render their `error-text` even while they hide it. */
const NOT_WRITTEN_BY_THE_PAGE = `.ep-form-modal__error, .ep-settings-form-footer__error, ${FIELD_HOSTS}`;

/** Where the page wrote this reason itself (`<small>{{ fieldErrors.customer }}</small>`): the element holding its text. */
export function writerOf(el: Element, reason: string): Element | null {
  for (const node of el.childNodes) {
    if (node instanceof Element) {
      const writer = node.matches(NOT_WRITTEN_BY_THE_PAGE) ? null : writerOf(node, reason);
      if (writer) return writer;
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.includes(reason)) return el;
  }
  return null;
}

const writes = (el: Element, reason: string): boolean => writerOf(el, reason) !== null;

/** Is this reason on screen, in a field painting it or written by the page? */
export function isSaid(root: Element, reason: string): boolean {
  const painted = [...root.querySelectorAll(FIELD_HOSTS)].some(
    (el) => el.matches(PAINTS_ITS_MESSAGE) && shownMessageOf(el) === reason,
  );
  return painted || writes(root, reason);
}

/** The refusal's message is also the reason of one of its fields (a name another record has), not the whole form's. */
export function repeatsAFieldReason(error: FormModalError | null | undefined): boolean {
  const message = error?.message;
  return Object.entries(error?.fields ?? {}).some(([name, reason]) => name !== NON_FIELD_ERRORS && reason === message);
}

/** That field says it under itself: a notice on top would only say it twice. */
export function saidUnderAField(root: Element, error: FormModalError | null | undefined): boolean {
  return !!error && repeatsAFieldReason(error) && isSaid(root, error.message);
}
