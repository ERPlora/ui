// Whether the screen on view is as narrow as a phone's, by the width of its page and not the window's: beside the docked
// assistant an 820 px tablet leaves the page about 460 px. The bar folds its end into «⋮» by it, and a screen lays itself
// out as on a phone by the same measure. The bar also folds a wider page's actions: a page that moves its main button to
// its foot then asks `useBarFolded`.
import { getCurrentInstance, inject, type InjectionKey, onBeforeUnmount, onMounted, provide, ref, type Ref } from 'vue';

/** The width of the page at or below which its screen is narrow. */
const NARROW_MAX_WIDTH = 767;

/** The answer of the first piece of a screen that asked, shared with all it paints or opens. */
const NARROW_PAGE: InjectionKey<Ref<boolean>> = Symbol('narrow-page');

/**
 * Whether the page (`.ion-page`) the calling component is on is 767 px wide or less, following it while the component
 * lives. What the screen opens outside its page (the «⋮» of the bar, a popover's content) gets the screen's answer; a
 * piece with no screen above it never turns narrow.
 */
export function useNarrowPage(): Ref<boolean> {
  const inherited = inject(NARROW_PAGE, null);
  if (inherited) return inherited;
  const narrow = ref(false);
  provide(NARROW_PAGE, narrow);
  const instance = getCurrentInstance();
  let sizes: ResizeObserver | undefined;
  onMounted(() => {
    // A root left out by its `v-if`, or several roots, leave a placeholder node where the component is.
    const own = instance?.proxy?.$el as Node | null | undefined;
    const page = (own instanceof Element ? own : own?.parentElement)?.closest('.ion-page');
    if (!page || typeof ResizeObserver === 'undefined') return;
    sizes = new ResizeObserver(([entry]) => {
      const { width } = entry.contentRect;
      // A page Ionic keeps hidden under the next one measures 0: it stays as it was.
      if (width > 0) narrow.value = width <= NARROW_MAX_WIDTH;
    });
    sizes.observe(page);
  });
  onBeforeUnmount(() => sizes?.disconnect());
  return narrow;
}
