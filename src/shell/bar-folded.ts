// Whether the bar of a page has folded the view's actions into its «⋮»: on a narrow page, and at any width while they
// would leave its title cut. The page and its bar share one answer, so a main button the page moves to its foot never
// ends up hidden in the menu.
import { computed, type ComputedRef, inject, type InjectionKey, provide, ref, type Ref } from 'vue';

import { useNarrowPage } from './narrow-page';

const CROWDED_BAR: InjectionKey<Ref<boolean>> = Symbol('crowded-bar');

/** Whether the title has no room beside the view's actions: written by the bar, read by the page that asked. */
export function crowdedBar(): Ref<boolean> {
  return inject(CROWDED_BAR, () => ref(false), true);
}

/**
 * Whether the view's actions are in the «⋮» of the bar. The page that paints the bar calls it: a main button that stays
 * at hand goes to the foot while it is true, instead of being one more action of the bar.
 */
export function useBarFolded(): ComputedRef<boolean> {
  const narrow = useNarrowPage();
  const crowded = ref(false);
  provide(CROWDED_BAR, crowded);
  return computed(() => narrow.value || crowded.value);
}
