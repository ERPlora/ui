// What a refused form still says while the person corrects it, as Odoo, WooCommerce and Shopify do: the notice of a
// refusal by fields goes as soon as something changes, each field's message as soon as that field changes, and a
// refusal of the whole form (`__all__`) or without fields stays until the next try. A refusal is told by its value,
// not by its object, so a parent that hands the same one again does not bring back what was corrected; an error that
// stays put between tries (a parent's prop, as FormModal's) needs `sayItAllAgain()`.
import { computed, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from 'vue';

import type { FormModalError } from './types';

/** The key of the whole form's reason (Django forms' `NON_FIELD_ERRORS`): it is no field. */
export const NON_FIELD_ERRORS = '__all__';

/** Whether the refused `key` is about `field`: the field itself, or an item of the list typed in it (`send_to.2`, the third
 *  email of «Send to»). A field of a row (`lines.0.price`) has a control of its own. Whether an item goes with its list
 *  is for whoever knows the form: one with a control of its own (a week's days) goes alone. */
export const isAbout = (key: string, field: string): boolean => key === field || key.replace(/\.\d+$/, '') === field;

/** The names of the ends of each range the server judges (`[['min_choices', 'max_choices']]`). */
export type Ranges = readonly (readonly string[])[];

/** The other ends of the range `name` is an end of, when the refusal names nothing of `name`: what they say is then
 *  about the range (a maximum below the minimum), which changing `name` may have corrected. */
export function otherEndsOf(name: string, ranges: Ranges, refused: Readonly<Record<string, string>>): string[] {
  const range = ranges.find((ends) => ends.includes(name));
  if (!range || Object.keys(refused).some((key) => isAbout(key, name))) return [];
  return range.filter((end) => end !== name);
}

export interface Refusal {
  /** Every field the refusal names, with its message (`{}` without a refusal by fields). */
  readonly refusedFields: ComputedRef<Readonly<Record<string, string>>>;
  /** What the fields still say: the refusal's messages but those of the fields changed since. */
  readonly fieldErrors: ComputedRef<Readonly<Record<string, string>>>;
  /** Whether the error's notice still has something to say. */
  readonly showsError: ComputedRef<boolean>;
  /** The person changed something: `field`, the one changed, when the form knows which. */
  changed(field?: string): void;
  /** A new try (or a new opening): every message is said again. */
  sayItAllAgain(): void;
}

export interface UseRefusalOptions {
  /** After a new refusal has reset what was corrected (`true`), or after the refusal went (`false`). */
  onRefusal?: (refused: boolean) => void;
}

export function useRefusal(
  error: MaybeRefOrGetter<FormModalError | null | undefined>,
  options: UseRefusalOptions = {},
): Refusal {
  const refusedFields = computed<Readonly<Record<string, string>>>(() => toValue(error)?.fields ?? {});
  /** Something was changed since the refusal: its notice has done its job. */
  const edited = shallowRef(false);
  /** The refused fields the person has changed since: their message has done its job too. */
  const corrected = shallowRef<ReadonlySet<string>>(new Set());
  const fieldErrors = computed<Readonly<Record<string, string>>>(() =>
    Object.fromEntries(Object.entries(refusedFields.value).filter(([name]) => !corrected.value.has(name))),
  );
  /** The notice only repeats what the marked fields say, unless the whole form is refused. */
  const onlyPointsAtFields = computed(() => {
    const names = Object.keys(refusedFields.value);
    return names.length > 0 && !names.includes(NON_FIELD_ERRORS);
  });
  const showsError = computed(() => !!toValue(error) && !(edited.value && onlyPointsAtFields.value));

  function changed(field?: string): void {
    edited.value = true;
    if (field && field !== NON_FIELD_ERRORS && !corrected.value.has(field)) {
      corrected.value = new Set([...corrected.value, field]);
    }
  }

  function sayItAllAgain(): void {
    edited.value = false;
    corrected.value = new Set();
  }

  // By value, not by object. Named, because an `ApiError`'s `message` is not enumerable and
  // `JSON.stringify` would leave it out.
  watch(
    () => {
      const current = toValue(error);
      return current ? JSON.stringify([current.status, current.code, current.message, current.fields]) : '';
    },
    (refusal) => {
      sayItAllAgain();
      options.onRefusal?.(!!refusal);
    },
  );

  return { refusedFields, fieldErrors, showsError, changed, sayItAllAgain };
}
