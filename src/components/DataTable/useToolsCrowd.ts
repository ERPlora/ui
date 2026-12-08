import { onBeforeUnmount, onMounted, onUpdated, type Ref, ref, watch } from 'vue';

import { barLayout, toolsCrowd } from './toolsFit';

/** Whether the list tools, each its own button, would push the toolbar's row onto one more line: measured when the row
 *  arrives, whenever it changes size or is painted again, and when the number of tools changes. Call from `setup`. */
export function useToolsCrowd(source: { bar: () => HTMLElement | null; count: () => number }): Ref<boolean> {
  const crowded = ref(false);
  function measure(): void {
    const bar = source.bar();
    const layout = bar ? barLayout(bar, bar.querySelector(':scope > .data-table__list-tools')) : null;
    if (layout) crowded.value = toolsCrowd(layout, source.count());
  }
  let observer: ResizeObserver | undefined;
  onMounted(() => {
    measure();
    const bar = source.bar();
    if (!bar || typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver(measure);
    observer.observe(bar);
  });
  onUpdated(measure);
  watch(source.count, measure, { flush: 'post' });
  onBeforeUnmount(() => observer?.disconnect());
  return crowded;
}
