// What a refused form still says while the person corrects it, as Odoo, WooCommerce and Shopify do: its notice, the
// reason of the whole form (`__all__`) included, goes as soon as something changes, since it may be what corrects it
// («No more than the 3 left»), and each field's message as soon as that field changes. A refusal is told by its value,
// not by its object, so a parent that hands the same one again does not bring back what was corrected; an error that
// stays put between tries (a parent's prop, as FormModal's) needs `sayItAllAgain()`.
import { computed, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from 'vue';

import { bringMarkIntoView } from './markInView';
import { isAbout, NON_FIELD_ERRORS } from './refusedNames';
import type { FormModalError } from './types';

/** The names of the fields the server judges together: the ends of a range (`[['min_choices', 'max_choices']]`) or what
 *  tells a record apart from another (`[['product_id', 'min_quantity']]`). A field may be in several. */
export type Ranges = readonly (readonly string[])[];

/** The fields judged together with `name`, when the refusal names nothing of `name`: what they say is then about them
 *  all (a maximum below the minimum), which changing `name` may have corrected. */
export function otherEndsOf(name: string, ranges: Ranges, refused: Readonly<Record<string, string>>): string[] {
  if (Object.keys(refused).some((key) => isAbout(key, name))) return [];
  return ranges.filter((ends) => ends.includes(name)).flatMap((ends) => ends.filter((end) => end !== name));
}

export interface Refusal {
  /** Every field the refusal names, with its message (`{}` without a refusal by fields). */
  readonly refusedFields: ComputedRef<Readonly<Record<string, string>>>;
  /** What the fields still say: the refusal's messages but those of the fields changed since, and the whole form's
   *  until anything changes. */
  readonly fieldErrors: ComputedRef<Readonly<Record<string, string>>>;
  /** Whether the error's notice still has something to say: until the person changes anything. */
  readonly showsError: ComputedRef<boolean>;
  /** The person changed something: `field`, the one changed, when the form knows which. */
  changed(field?: string): void;
  /** A new try (or a new opening): every message is said again, and brought into view as a new refusal is. */
  sayItAllAgain(): void;
}

export interface UseRefusalOptions {
  /** After a new refusal has reset what was corrected (`true`), or after the refusal went (`false`). */
  onRefusal?: (refused: boolean) => void;
  /** Where the form is painted: what a refusal says there comes into view, since the button pressed may be far from it.
   *  Nothing while it gives nothing (a save nobody pressed must not move the page). */
  inView?: MaybeRefOrGetter<Element | null | undefined>;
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
    Object.fromEntries(
      Object.entries(refusedFields.value).filter(([name]) => (name === NON_FIELD_ERRORS ? !edited.value : !corrected.value.has(name))),
    ),
  );
  const showsError = computed(() => !!toValue(error) && !edited.value);

  function changed(field?: string): void {
    edited.value = true;
    if (field && !corrected.value.has(field)) {
      corrected.value = new Set([...corrected.value, field]);
    }
  }

  function forgetCorrections(): void {
    edited.value = false;
    corrected.value = new Set();
  }

  function bringIntoView(): void {
    const said = toValue(error);
    if (said) void bringMarkIntoView(toValue(options.inView), { reasons: Object.values(refusedFields.value), message: said.message });
  }

  function sayItAllAgain(): void {
    forgetCorrections();
    bringIntoView();
  }

  // By value, not by object. Named, because an `ApiError`'s `message` is not enumerable and
  // `JSON.stringify` would leave it out.
  watch(
    () => {
      const current = toValue(error);
      return current ? JSON.stringify([current.status, current.code, current.message, current.fields]) : '';
    },
    (refusal) => {
      forgetCorrections();
      bringIntoView();
      options.onRefusal?.(!!refusal);
    },
  );

  return { refusedFields, fieldErrors, showsError, changed, sayItAllAgain };
}
