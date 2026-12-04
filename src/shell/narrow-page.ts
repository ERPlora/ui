// Whether the screen on view is as narrow as a phone's, by the width of its page and not the window's: beside the docked
// assistant an 820 px tablet leaves the page about 460 px. The bar folds its end into «⋮» by it, and a screen that lays
// itself out as on a phone (its main button at the foot) follows the same measure, so both change at once.
import { getCurrentInstance, onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/** The width of the page at or below which its screen is narrow. */
const NARROW_MAX_WIDTH = 767;

/**
 * Whether the page (`.ion-page`) the calling component is on is 767 px wide or less, following it while the component
 * lives. Outside a page, as the content of a popover is, it never turns narrow: the screen that opens it passes it on.
 */
export function useNarrowPage(): Ref<boolean> {
  const narrow = ref(false);
  const instance = getCurrentInstance();
  let sizes: ResizeObserver | undefined;
  onMounted(() => {
    const own = instance?.proxy?.$el as Element | null | undefined;
    const page = own instanceof Element ? own.closest('.ion-page') : null;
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
