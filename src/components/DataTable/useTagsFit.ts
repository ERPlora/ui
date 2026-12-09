import { onBeforeUnmount, onMounted, type Ref, ref, watch } from 'vue';

import { cssZoomOf } from '../../shell/css-zoom';
import { tagsThatFit } from './tagsFit';
import { cssPx } from './useCellsWidth';

/** The width of the «+N», whatever it counts: it never changes how many labels fit. */
export const REST_REM = 2.25;
const FALLBACK_REM_PX = 16;

/** A label's own width. One the cell shrank hides part of its text, which its box still counts (rounded). */
const ownWidth = (tag: Element, zoom: number): number => Math.max(tag.getBoundingClientRect().width / zoom, tag.scrollWidth - 0.5);

/** How many labels of a cell fit in it, measured as it is painted: when it arrives, whenever it changes size and
 *  whenever its labels change. Call from `setup`. */
export function useTagsFit(list: Ref<HTMLElement | null>, labels: () => readonly string[]): Ref<number> {
  const shown = ref(labels().length);
  function measure(): void {
    const el = list.value;
    if (!el) return;
    const zoom = cssZoomOf(el);
    shown.value = tagsThatFit({
      tags: [...el.children].slice(0, labels().length).map((tag) => ownWidth(tag, zoom)),
      room: el.getBoundingClientRect().width / zoom,
      gap: cssPx(getComputedStyle(el).columnGap),
      rest: REST_REM * (cssPx(getComputedStyle(document.documentElement).fontSize) || FALLBACK_REM_PX),
    });
  }
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
  onMounted(() => {
    measure();
    if (list.value) observer?.observe(list.value);
  });
  watch(() => labels().join('\n'), measure, { flush: 'post' });
  onBeforeUnmount(() => observer?.disconnect());
  return shown;
}
