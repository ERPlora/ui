// What a form still needs from the person, told when they press Save: Save stays on, and the press marks each field that
// is missing instead of sending. It speaks through the same channel as a refusal, so the marks come and go alike.
import { computed, shallowRef, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue';

import type { FormModalError, MissingFields } from './types';

type Reasons = Readonly<Record<string, string>>;

export interface StoppedByMissing {
  /** The refusal to say: the fields the last press found missing, else the command's own error. */
  readonly refusal: ComputedRef<FormModalError | null | undefined>;
  /** Whether the last press was stopped by a missing field. */
  readonly stopped: ComputedRef<boolean>;
  /** Asked on each press: `true`, something is missing and nothing is sent. */
  stops(): boolean;
  /** The reasons, but those of a field filled in since, whoever filled it in. */
  stillMissing(reasons: Reasons): Reasons;
  /** The form starts afresh: nothing is marked. */
  forget(): void;
}

/** `fillIn` says it for a field that comes without words of its own: FormModal has them; a page gives each field its words. */
export function useMissingFields(
  missing: MaybeRefOrGetter<MissingFields | undefined>,
  error: MaybeRefOrGetter<FormModalError | null | undefined>,
  fillIn: () => string = () => '',
): StoppedByMissing {
  const reasons = computed<Reasons>(() =>
    Object.fromEntries(Object.entries(toValue(missing) ?? {}).map(([name, words]) => [name, words || fillIn()])),
  );
  const found = shallowRef<Reasons | null>(null);

  function stops(): boolean {
    found.value = Object.keys(reasons.value).length > 0 ? reasons.value : null;
    return found.value !== null;
  }

  function stillMissing(said: Reasons): Reasons {
    if (!found.value) return said;
    return Object.fromEntries(Object.entries(said).filter(([name]) => name in reasons.value));
  }

  return {
    refusal: computed(() => (found.value ? { message: '', fields: found.value } : toValue(error))),
    stopped: computed(() => found.value !== null),
    stops,
    stillMissing,
    forget: () => (found.value = null),
  };
}

const isBlank = (value: unknown): boolean =>
  typeof value === 'string' ? value.trim() === '' : value === null || value === undefined || value === false;

/** The fields with nothing in them, for `missing`: a blank text, nothing chosen, or a condition not met. `words` are the
 *  page's own for a field «Fill in this field.» does not explain. */
export const missingOf = (values: Readonly<Record<string, unknown>>, words: Reasons = {}): MissingFields =>
  Object.fromEntries(Object.keys(values).filter((name) => isBlank(values[name])).map((name) => [name, words[name] ?? '']));
