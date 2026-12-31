// A refusal's red notice says only what no field of the form says under itself: the same reason above and under the
// field is said twice, and the notice above would be what a refused «Save» brings into view instead of the field.
import { nextTick, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';

import { repeatsAFieldReason, saidUnderAField } from './formFields';
import type { FormModalError } from './types';

/** Whether the refusal's message is the reason a field of `form` says under itself. Until the form has painted, its
 *  fields are taken to say it, so the notice never shows up only to go. */
export function useSaidUnderAField(
  form: MaybeRefOrGetter<Element | null | undefined>,
  error: MaybeRefOrGetter<FormModalError | null | undefined>,
): Readonly<Ref<boolean>> {
  const said = shallowRef(false);
  watch(
    () => toValue(error),
    (refusal) => {
      said.value = repeatsAFieldReason(refusal);
      void nextTick(() => {
        const root = toValue(form);
        if (root) said.value = saidUnderAField(root, refusal);
      });
    },
    { immediate: true },
  );
  return readonly(said);
}
