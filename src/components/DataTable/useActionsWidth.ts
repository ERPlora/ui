import { onBeforeUnmount, ref, watch } from 'vue';

const ACTIONS_CELL = 'tr.data-table__row > td.data-table__cell--actions';

/** A computed length in px ('8px'); 'normal' or nothing is 0. */
const px = (length: string): number => parseFloat(length) || 0;

function sidesPx(style: CSSStyleDeclaration, edge: 'margin' | 'padding' | 'border'): number {
  const [start, end] = edge === 'border' ? ['borderLeftWidth', 'borderRightWidth'] as const : [`${edge}Left`, `${edge}Right`] as const;
  return px(style[start]) + px(style[end]);
}

/** What a row actions cell needs to hold its controls side by side, in CSS px (`offsetWidth`, which a zoomed
 *  interface does not scale): the controls with their margins, the gaps between them and the cell's padding and
 *  borders. 0 while it holds nothing the browser has sized. */
export function actionsCellNeed(cell: HTMLElement): number {
  const strip = cell.firstElementChild;
  const controls = [...(strip?.children ?? [])].filter((el): el is HTMLElement => el instanceof HTMLElement && el.offsetWidth > 0);
  if (!strip || !controls.length) return 0;
  const widths = controls.reduce((sum, el) => sum + el.offsetWidth + sidesPx(getComputedStyle(el), 'margin'), 0);
  const gaps = px(getComputedStyle(strip).columnGap) * (controls.length - 1);
  const style = getComputedStyle(cell);
  return Math.ceil(widths + gaps + sidesPx(style, 'padding') + sidesPx(style, 'border'));
}

/** The widest row actions cell in the box, measured as it is painted: whenever a row comes or goes and whenever a
 *  control changes size (Ionic hydrating a button, a font arriving, another language). 0 with nothing to measure. */
export function useActionsWidth(box: () => HTMLElement | null) {
  const measured = ref(0);
  const watched = new Set<Element>();
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
  const rows = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(track);

  function cells(): HTMLElement[] {
    return [...(box()?.querySelectorAll<HTMLElement>(ACTIONS_CELL) ?? [])];
  }
  function measure(): void {
    measured.value = Math.max(0, ...cells().map(actionsCellNeed));
  }
  /** Watches the size of every control on screen, and only those. */
  function track(): void {
    const controls = new Set(cells().flatMap((cell) => [...(cell.firstElementChild?.children ?? [])]));
    for (const el of watched) {
      if (!controls.has(el)) sizes?.unobserve(el);
    }
    for (const el of controls) {
      if (!watched.has(el)) sizes?.observe(el);
    }
    watched.clear();
    controls.forEach((el) => watched.add(el));
    measure();
  }
  watch(
    box,
    (el) => {
      rows?.disconnect();
      if (el) rows?.observe(el, { childList: true, subtree: true });
      track();
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => {
    rows?.disconnect();
    sizes?.disconnect();
  });

  return { measured };
}
