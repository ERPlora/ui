import { type Ref, ref, watch } from 'vue';

/** A value the table keeps itself until the parent hands one over (`undefined` = not handed): every value the
 *  parent gives is applied as it changes, and what the person picks is kept here and told to the parent. A page
 *  that only gives a starting value, and never listens, still sees the person's picks. */
export function useControlled<V>(given: () => V | undefined, initial: V, tell: (value: V) => void) {
  const value = ref(initial) as Ref<V>;
  watch(
    given,
    (next) => {
      if (next !== undefined) value.value = next;
    },
    { immediate: true },
  );

  function set(next: V): void {
    value.value = next;
    tell(next);
  }

  return { value, set };
}
